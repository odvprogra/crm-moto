using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Application;

public sealed record LoginCommand(string Email, string Password) : IRequest<LoginResult>;

public sealed record LoginResult(string AccessToken, DateTime ExpiresAt, UserDto User);

public sealed class LoginValidator : AbstractValidator<LoginCommand>
{
    public LoginValidator()
    {
        RuleFor(c => c.Email).NotEmpty().WithMessage("Ingresa tu correo.");
        RuleFor(c => c.Password).NotEmpty().WithMessage("Ingresa tu contraseña.");
    }
}

public sealed class LoginHandler(
    IUserRepository users,
    IPasswordHasher hasher,
    ITokenIssuer tokens,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<LoginCommand, LoginResult>
{
    public async Task<LoginResult> Handle(LoginCommand command, CancellationToken cancellationToken)
    {
        User? user;
        try
        {
            user = await users.FindByEmailAsync(Email.Create(command.Email), cancellationToken);
        }
        catch (DomainException)
        {
            user = null;
        }

        if (user is null || !user.IsActive || !hasher.Verify(user.PasswordHash, command.Password))
        {
            throw new UnauthorizedException("auth.invalid_credentials", "El correo o la contraseña no son correctos.");
        }

        user.RecordLogin(clock.GetUtcNow().UtcDateTime);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        var token = tokens.Issue(user);
        return new LoginResult(token.AccessToken, token.ExpiresAt, user.ToDto());
    }
}

public sealed record RegisterUserCommand(string FullName, string Email, string Password, IReadOnlyList<string> Roles) : IRequest<Guid>;

public sealed class RegisterUserValidator : AbstractValidator<RegisterUserCommand>
{
    public RegisterUserValidator()
    {
        RuleFor(c => c.FullName).NotEmpty().MaximumLength(120).WithMessage("El nombre es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.Email).NotEmpty().EmailAddress().WithMessage("El correo electrónico no es válido.");
        RuleFor(c => c.Password).MinimumLength(8).WithMessage("La contraseña debe tener al menos 8 caracteres.");
        RuleFor(c => c.Roles).NotEmpty().WithMessage("Indica al menos un rol.");
    }
}

public sealed class RegisterUserHandler(
    IUserRepository users,
    IPasswordHasher hasher,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<RegisterUserCommand, Guid>
{
    public async Task<Guid> Handle(RegisterUserCommand command, CancellationToken cancellationToken)
    {
        var email = Email.Create(command.Email);
        if (await users.EmailExistsAsync(email, cancellationToken))
        {
            throw new ConflictException("user.email_taken", "Ya existe un usuario con ese correo.");
        }

        var user = User.Register(command.FullName, email, hasher.Hash(command.Password), command.Roles, clock.GetUtcNow().UtcDateTime);
        users.Add(user);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return user.Id;
    }
}

public sealed record ChangeUserRolesCommand(Guid UserId, IReadOnlyList<string> Roles) : IRequest;

public sealed class ChangeUserRolesHandler(IUserRepository users, IUnitOfWork unitOfWork) : IRequestHandler<ChangeUserRolesCommand>
{
    public async Task Handle(ChangeUserRolesCommand command, CancellationToken cancellationToken)
    {
        var user = await users.GetAsync(command.UserId, cancellationToken) ?? throw UserErrors.NotFound();
        user.ChangeRoles(command.Roles);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record DeactivateUserCommand(Guid UserId) : IRequest;

public sealed class DeactivateUserHandler(IUserRepository users, ICurrentUser currentUser, IUnitOfWork unitOfWork)
    : IRequestHandler<DeactivateUserCommand>
{
    public async Task Handle(DeactivateUserCommand command, CancellationToken cancellationToken)
    {
        if (command.UserId == currentUser.UserId)
        {
            throw new DomainException("user.cannot_deactivate_self", "No puedes desactivar tu propia cuenta.");
        }

        var user = await users.GetAsync(command.UserId, cancellationToken) ?? throw UserErrors.NotFound();
        user.Deactivate();
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ChangeOwnPasswordCommand(string CurrentPassword, string NewPassword) : IRequest<Guid>;

public sealed class ChangeOwnPasswordValidator : AbstractValidator<ChangeOwnPasswordCommand>
{
    public ChangeOwnPasswordValidator()
    {
        RuleFor(c => c.CurrentPassword).NotEmpty().WithMessage("Ingresa tu contraseña actual.");
        RuleFor(c => c.NewPassword).MinimumLength(8).WithMessage("La contraseña debe tener al menos 8 caracteres.");
        RuleFor(c => c.NewPassword)
            .NotEqual(c => c.CurrentPassword)
            .When(c => !string.IsNullOrEmpty(c.NewPassword))
            .WithMessage("La contraseña nueva debe ser distinta de la actual.");
    }
}

public sealed class ChangeOwnPasswordHandler(
    IUserRepository users,
    IPasswordHasher hasher,
    ICurrentUser currentUser,
    IUnitOfWork unitOfWork) : IRequestHandler<ChangeOwnPasswordCommand, Guid>
{
    public async Task<Guid> Handle(ChangeOwnPasswordCommand command, CancellationToken cancellationToken)
    {
        var user = await users.GetAsync(currentUser.UserId, cancellationToken) ?? throw UserErrors.NotFound();
        if (!hasher.Verify(user.PasswordHash, command.CurrentPassword))
        {
            throw new DomainException("user.current_password_invalid", "La contraseña actual no es correcta.");
        }

        user.ChangePassword(hasher.Hash(command.NewPassword));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return user.Id;
    }
}

public sealed record ResetUserPasswordCommand(Guid UserId, string NewPassword) : IRequest;

public sealed class ResetUserPasswordValidator : AbstractValidator<ResetUserPasswordCommand>
{
    public ResetUserPasswordValidator()
    {
        RuleFor(c => c.NewPassword).MinimumLength(8).WithMessage("La contraseña debe tener al menos 8 caracteres.");
    }
}

public sealed class ResetUserPasswordHandler(IUserRepository users, IPasswordHasher hasher, IUnitOfWork unitOfWork)
    : IRequestHandler<ResetUserPasswordCommand>
{
    public async Task Handle(ResetUserPasswordCommand command, CancellationToken cancellationToken)
    {
        var user = await users.GetAsync(command.UserId, cancellationToken) ?? throw UserErrors.NotFound();
        user.ResetPassword(hasher.Hash(command.NewPassword));
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ListUsersQuery(PageRequest Page, string? Search) : IRequest<PagedList<UserDto>>;

public sealed record GetUserQuery(Guid UserId) : IRequest<UserDto?>;

public sealed record GetSessionStateQuery(Guid UserId) : IRequest<SessionStateDto?>;

public static class UserErrors
{
    public static NotFoundException NotFound() => new("user.not_found", "El usuario no existe.");
}

public static class UserMapping
{
    public static UserDto ToDto(this User user) =>
        new(user.Id, user.FullName, user.Email.Value, user.Roles, user.IsActive, user.CreatedAt, user.LastLoginAt);
}
