using System.Text.RegularExpressions;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Identity.Domain;

public static class UserRoles
{
    public const string Admin = "Admin";
    public const string Sales = "Sales";
    public const string Receptionist = "Receptionist";
    public const string Technician = "Technician";
    public const string WorkshopManager = "WorkshopManager";

    public static readonly IReadOnlyList<string> All = [Admin, Sales, Receptionist, Technician, WorkshopManager];
}

public sealed partial record Email
{
    private Email(string value) => Value = value;

    public string Value { get; }

    public static Email Create(string? value)
    {
        var normalized = value?.Trim().ToLowerInvariant() ?? string.Empty;
        if (normalized.Length > 160 || !Pattern().IsMatch(normalized))
        {
            throw new DomainException("user.invalid_email", "El correo electrónico no es válido.");
        }
        return new Email(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex Pattern();
}

public sealed record UserRegisteredDomainEvent(Guid UserId, string FullName, string Email, IReadOnlyList<string> Roles) : DomainEvent;

public sealed record UserRolesChangedDomainEvent(Guid UserId, string FullName, IReadOnlyList<string> Roles) : DomainEvent;

public sealed record UserDeactivatedDomainEvent(Guid UserId) : DomainEvent;

public sealed record UserPasswordChangedDomainEvent(Guid UserId) : DomainEvent;

public sealed class User : AggregateRoot
{
    private User()
    {
    }

    public string FullName { get; private set; } = string.Empty;
    public Email Email { get; private set; } = null!;
    public string PasswordHash { get; private set; } = string.Empty;
    public List<string> Roles { get; private set; } = [];
    public bool IsActive { get; private set; }
    public int TokenVersion { get; private set; } = 1;
    public DateTime CreatedAt { get; private set; }
    public DateTime? LastLoginAt { get; private set; }

    public static User Register(string fullName, Email email, string passwordHash, IEnumerable<string> roles, DateTime now)
    {
        var user = new User
        {
            FullName = Guard.Required(fullName, "user.full_name_required", "El nombre es obligatorio."),
            Email = email,
            PasswordHash = Guard.Required(passwordHash, "user.password_required", "La contraseña es obligatoria."),
            Roles = ValidRoles(roles),
            IsActive = true,
            TokenVersion = 1,
            CreatedAt = now,
        };
        user.Raise(new UserRegisteredDomainEvent(user.Id, user.FullName, user.Email.Value, user.Roles));
        return user;
    }

    public void ChangeRoles(IEnumerable<string> roles)
    {
        EnsureActive();
        Roles = ValidRoles(roles);
        TokenVersion++;
        Raise(new UserRolesChangedDomainEvent(Id, FullName, Roles));
    }

    public void Deactivate()
    {
        EnsureActive();
        IsActive = false;
        TokenVersion++;
        Raise(new UserDeactivatedDomainEvent(Id));
    }

    public void ChangePassword(string passwordHash)
    {
        EnsureActive();
        PasswordHash = Guard.Required(passwordHash, "user.password_required", "La contraseña es obligatoria.");
        Raise(new UserPasswordChangedDomainEvent(Id));
    }

    public void ResetPassword(string passwordHash)
    {
        ChangePassword(passwordHash);
        TokenVersion++;
    }

    public void RecordLogin(DateTime now)
    {
        EnsureActive();
        LastLoginAt = now;
    }

    private void EnsureActive()
    {
        if (!IsActive)
        {
            throw new DomainException("user.inactive", "El usuario está desactivado.");
        }
    }

    private static List<string> ValidRoles(IEnumerable<string> roles)
    {
        var list = roles.Distinct().ToList();
        if (list.Count == 0 || list.Any(role => !UserRoles.All.Contains(role)))
        {
            throw new DomainException(
                "user.invalid_roles",
                $"Indica al menos un rol válido: {string.Join(", ", UserRoles.All)}.");
        }
        return list;
    }
}
