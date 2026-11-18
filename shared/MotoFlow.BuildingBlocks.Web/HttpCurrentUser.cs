using Microsoft.AspNetCore.Http;
using MotoFlow.BuildingBlocks.Application;

namespace MotoFlow.BuildingBlocks.Web;

public sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private static readonly Guid SystemUserId = Guid.Empty;

    public Guid UserId =>
        Guid.TryParse(accessor.HttpContext?.User.FindFirst("sub")?.Value, out var id) ? id : SystemUserId;

    public string Name => accessor.HttpContext?.User.FindFirst("name")?.Value ?? "Sistema";

    public bool IsAuthenticated => accessor.HttpContext?.User.Identity?.IsAuthenticated ?? false;

    public bool IsInRole(string role) => accessor.HttpContext?.User.IsInRole(role) ?? false;
}
