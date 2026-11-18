namespace MotoFlow.BuildingBlocks.Application;

public interface ICurrentUser
{
    Guid UserId { get; }
    string Name { get; }
    bool IsAuthenticated { get; }
    bool IsInRole(string role);
}
