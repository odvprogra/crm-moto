using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var configuration = builder.Configuration;
var authority = (configuration["Jwt:Authority"] ?? "http://localhost:5101").TrimEnd('/');

builder.Logging.ClearProviders();
builder.Logging.AddSimpleConsole(options =>
{
    options.SingleLine = true;
    options.TimestampFormat = "yyyy-MM-dd HH:mm:ss ";
    options.UseUtcTimestamp = true;
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    options.ForwardLimit = 2;
});

builder.Services.AddMemoryCache();
builder.Services.AddHttpClient("identity-session", client =>
{
    client.BaseAddress = new Uri(authority);
    client.Timeout = TimeSpan.FromSeconds(2);
});

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MetadataAddress = $"{authority}/.well-known/openid-configuration";
        options.RequireHttpsMetadata = false;
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = configuration["Jwt:Issuer"] ?? "motoflow-identity",
            ValidAudience = configuration["Jwt:Audience"] ?? "motoflow-api",
            NameClaimType = "name",
            RoleClaimType = "role",
            ClockSkew = TimeSpan.FromMinutes(1),
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var sub = context.Principal?.FindFirst("sub")?.Value;
                if (!Guid.TryParse(sub, out var userId))
                {
                    context.Fail("Token sin identificador de usuario.");
                    return;
                }

                var tokenVersion = int.TryParse(context.Principal?.FindFirst("ver")?.Value, out var parsed) ? parsed : 1;
                var cache = context.HttpContext.RequestServices.GetRequiredService<IMemoryCache>();
                var httpFactory = context.HttpContext.RequestServices.GetRequiredService<IHttpClientFactory>();
                var state = await ResolveSessionStateAsync(cache, httpFactory, userId, tokenVersion, context.HttpContext.RequestAborted);
                if (state is null || !state.IsActive || tokenVersion < state.TokenVersion)
                {
                    context.Fail("Tu sesión fue revocada. Vuelve a iniciar sesión.");
                }
            },
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("admin", policy => policy.RequireRole("Admin"))
    .AddPolicy("sales", policy => policy.RequireRole("Admin", "Sales"))
    .AddPolicy("customers", policy => policy.RequireRole("Admin", "Sales", "Receptionist"))
    .AddPolicy("workshop", policy => policy.RequireRole("Admin", "Receptionist", "Technician", "WorkshopManager"))
    .AddPolicy("inventory", policy => policy.RequireRole("Admin", "Technician", "WorkshopManager"));

var loginPermitLimit = Math.Max(1, configuration.GetValue("RateLimiting:Login:PermitLimit", 10));
var loginWindow = TimeSpan.FromSeconds(Math.Max(1, configuration.GetValue("RateLimiting:Login:WindowSeconds", 60)));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientAddress(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = loginPermitLimit, Window = loginWindow, QueueLimit = 0 }));
    options.AddPolicy("change-password", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst("sub")?.Value ?? ClientAddress(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = loginPermitLimit, Window = loginWindow, QueueLimit = 0 }));
    options.OnRejected = (context, _) =>
    {
        context.HttpContext.Response.Headers.RetryAfter =
            ((int)loginWindow.TotalSeconds).ToString(CultureInfo.InvariantCulture);
        return ValueTask.CompletedTask;
    };
});

builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        var problem = context.ProblemDetails;
        problem.Instance ??= context.HttpContext.Request.Path;
        (problem.Extensions["code"], problem.Detail) = problem.Status switch
        {
            StatusCodes.Status401Unauthorized => ((object?)"unauthorized", "Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión."),
            StatusCodes.Status403Forbidden => ("forbidden", "No tienes permiso para realizar esta acción."),
            StatusCodes.Status404NotFound => ("not_found", "La ruta no existe."),
            StatusCodes.Status429TooManyRequests => ("too_many_requests", "Demasiados intentos. Espera un momento y vuelve a intentarlo."),
            StatusCodes.Status502BadGateway or StatusCodes.Status503ServiceUnavailable or StatusCodes.Status504GatewayTimeout =>
                ("service_unavailable", "El servicio no está disponible en este momento. Inténtalo de nuevo."),
            _ => ("error", problem.Detail),
        };
    };
});

builder.Services.AddHealthChecks();
builder.Services.AddReverseProxy().LoadFromConfig(configuration.GetSection("ReverseProxy"));

var app = builder.Build();

app.UseForwardedHeaders();
app.UseStatusCodePages();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapHealthChecks("/health");
app.MapReverseProxy();

await app.RunAsync();

static string ClientAddress(HttpContext context) =>
    context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

static async Task<SessionState?> ResolveSessionStateAsync(
    IMemoryCache cache,
    IHttpClientFactory httpFactory,
    Guid userId,
    int tokenVersion,
    CancellationToken cancellationToken)
{
    var key = $"session-state:{userId}";
    if (cache.TryGetValue(key, out SessionState? cached) && cached is not null && cached.IsActive && tokenVersion <= cached.TokenVersion)
    {
        return cached;
    }

    try
    {
        var client = httpFactory.CreateClient("identity-session");
        using var response = await client.GetAsync($"/.well-known/session-state/{userId}", cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }

        response.EnsureSuccessStatusCode();
        var state = await response.Content.ReadFromJsonAsync<SessionState>(cancellationToken);
        if (state is not null)
        {
            cache.Set(key, state, TimeSpan.FromSeconds(1));
        }

        return state;
    }
    catch
    {
        return cached;
    }
}

internal sealed record SessionState(bool IsActive, int TokenVersion);
