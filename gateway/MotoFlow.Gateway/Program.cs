using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var configuration = builder.Configuration;

builder.Logging.ClearProviders();
builder.Logging.AddSimpleConsole(options =>
{
    options.SingleLine = true;
    options.TimestampFormat = "yyyy-MM-dd HH:mm:ss ";
    options.UseUtcTimestamp = true;
});

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        var authority = configuration["Jwt:Authority"] ?? "http://localhost:5101";
        options.MetadataAddress = $"{authority.TrimEnd('/')}/.well-known/openid-configuration";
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

app.UseStatusCodePages();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapHealthChecks("/health");
app.MapReverseProxy();

await app.RunAsync();

static string ClientAddress(HttpContext context)
{
    var forwarded = context.Request.Headers["X-Forwarded-For"].ToString().Split(',')[0].Trim();
    return forwarded.Length > 0 ? forwarded : context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}
