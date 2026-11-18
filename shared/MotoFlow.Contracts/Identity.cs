namespace MotoFlow.Contracts.Identity;

public sealed record UserRegistered(Guid UserId, string FullName, string Email, IReadOnlyList<string> Roles) : IntegrationEvent;

public sealed record UserRoleChanged(Guid UserId, string FullName, IReadOnlyList<string> Roles) : IntegrationEvent;

public sealed record UserDeactivated(Guid UserId) : IntegrationEvent;
