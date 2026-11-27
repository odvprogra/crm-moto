using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Identity.Application;
using MotoFlow.Identity.Infrastructure;

namespace MotoFlow.Identity.Api;

public sealed record LoginRequest(string Email, string Password);

public sealed record RegisterUserRequest(string FullName, string Email, string Password, IReadOnlyList<string> Roles);

public sealed record ChangeRolesRequest(IReadOnlyList<string> Roles);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public sealed record ResetPasswordRequest(string NewPassword);

public static class Endpoints
{
    public static void MapDiscoveryEndpoints(this WebApplication app)
    {
        app.MapGet("/.well-known/openid-configuration", (HttpContext http, IConfiguration configuration) =>
        {
            var authority = $"{http.Request.Scheme}://{http.Request.Host}";
            return Results.Ok(new Dictionary<string, object>
            {
                ["issuer"] = configuration["Jwt:Issuer"] ?? "motoflow-identity",
                ["jwks_uri"] = $"{authority}/.well-known/jwks.json",
                ["id_token_signing_alg_values_supported"] = new[] { "RS256" },
            });
        }).AllowAnonymous().ExcludeFromDescription();

        app.MapGet("/.well-known/jwks.json", (SigningKeys keys) =>
            Results.Ok(new Dictionary<string, object>
            {
                ["keys"] = new[]
                {
                    new Dictionary<string, string>
                    {
                        ["kty"] = keys.PublicKey.Kty,
                        ["use"] = keys.PublicKey.Use,
                        ["alg"] = keys.PublicKey.Alg,
                        ["kid"] = keys.PublicKey.Kid,
                        ["n"] = keys.PublicKey.N,
                        ["e"] = keys.PublicKey.E,
                    },
                },
            })).AllowAnonymous().ExcludeFromDescription();

        app.MapGet("/.well-known/session-state/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetSessionStateQuery(id), ct) is { } state ? Results.Ok(state) : Results.NotFound())
            .AllowAnonymous()
            .ExcludeFromDescription();
    }

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/v1/auth").WithTags("Autenticación");

        auth.MapPost("/login", async (LoginRequest request, ISender sender, CancellationToken ct) =>
                Results.Ok(await sender.Send(new LoginCommand(request.Email, request.Password), ct)))
            .AllowAnonymous();

        auth.MapGet("/me", async (ICurrentUser currentUser, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetUserQuery(currentUser.UserId), ct) is { } user
                ? Results.Ok(user)
                : throw UserErrors.NotFound());

        auth.MapPost("/change-password", async (ChangePasswordRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new ChangeOwnPasswordCommand(request.CurrentPassword, request.NewPassword), ct);
            return Results.Ok(await sender.Send(new GetUserQuery(id), ct));
        });
    }

    public static void MapUserEndpoints(this WebApplication app)
    {
        var users = app.MapGroup("/api/v1/users").WithTags("Usuarios").RequireRoles(Roles.Admin);

        users.MapGet("/", async ([AsParameters] PageQuery page, string? search, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListUsersQuery(page.ToRequest(), search), ct)));

        users.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetUserQuery(id), ct) is { } user ? Results.Ok(user) : throw UserErrors.NotFound());

        users.MapPost("/", async (RegisterUserRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new RegisterUserCommand(request.FullName, request.Email, request.Password, request.Roles), ct);
            return Results.Created($"/api/v1/users/{id}", await sender.Send(new GetUserQuery(id), ct));
        });

        users.MapPut("/{id:guid}/roles", async (Guid id, ChangeRolesRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new ChangeUserRolesCommand(id, request.Roles), ct);
            return Results.Ok(await sender.Send(new GetUserQuery(id), ct));
        });

        users.MapPost("/{id:guid}/reset-password", async (Guid id, ResetPasswordRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new ResetUserPasswordCommand(id, request.NewPassword), ct);
            return Results.Ok(await sender.Send(new GetUserQuery(id), ct));
        });

        users.MapPost("/{id:guid}/deactivate", async (Guid id, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new DeactivateUserCommand(id), ct);
            return Results.Ok(await sender.Send(new GetUserQuery(id), ct));
        });
    }
}
