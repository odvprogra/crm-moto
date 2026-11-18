using Microsoft.AspNetCore.Builder;
using MotoFlow.BuildingBlocks.Application;

namespace MotoFlow.BuildingBlocks.Web;

public static class EndpointExtensions
{
    public static TBuilder RequireRoles<TBuilder>(this TBuilder builder, params string[] roles)
        where TBuilder : IEndpointConventionBuilder =>
        builder.RequireAuthorization(policy => policy.RequireRole(roles));
}

public sealed record PageQuery(int? Page, int? Size)
{
    public PageRequest ToRequest() => new(Page, Size);
}
