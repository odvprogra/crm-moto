using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Application;

public interface IUserRepository
{
    Task<User?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<User?> FindByEmailAsync(Email email, CancellationToken cancellationToken);
    Task<bool> EmailExistsAsync(Email email, CancellationToken cancellationToken);
    void Add(User user);
}

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string passwordHash, string password);
}

public sealed record IssuedToken(string AccessToken, DateTime ExpiresAt);

public interface ITokenIssuer
{
    IssuedToken Issue(User user);
}

public sealed record UserDto(
    Guid Id,
    string FullName,
    string Email,
    IReadOnlyList<string> Roles,
    bool IsActive,
    DateTime CreatedAt,
    DateTime? LastLoginAt);

public sealed record SessionStateDto(bool IsActive, int TokenVersion);
