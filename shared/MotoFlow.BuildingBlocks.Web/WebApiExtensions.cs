using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using MotoFlow.BuildingBlocks.Application;
using Scalar.AspNetCore;

namespace MotoFlow.BuildingBlocks.Web;

public static class WebApiExtensions
{
    public const string CorrelationHeader = "X-Correlation-Id";

    public static WebApplicationBuilder AddMotoFlowWebApi(this WebApplicationBuilder builder, SecurityKey? signingKey = null)
    {
        var configuration = builder.Configuration;

        builder.Logging.ClearProviders();
        builder.Logging.AddSimpleConsole(options =>
        {
            options.IncludeScopes = true;
            options.SingleLine = true;
            options.TimestampFormat = "yyyy-MM-dd HH:mm:ss ";
            options.UseUtcTimestamp = true;
        });

        builder.Services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower));
        });

        builder.Services.AddProblemDetails(options =>
        {
            options.CustomizeProblemDetails = context =>
            {
                var problem = context.ProblemDetails;
                problem.Instance ??= context.HttpContext.Request.Path;
                if (problem.Extensions.ContainsKey("code"))
                {
                    return;
                }

                (problem.Extensions["code"], problem.Detail) = problem.Status switch
                {
                    StatusCodes.Status401Unauthorized => ((object?)"unauthorized", problem.Detail ?? "Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión."),
                    StatusCodes.Status403Forbidden => ("forbidden", problem.Detail ?? "No tienes permiso para realizar esta acción."),
                    StatusCodes.Status404NotFound => ("not_found", problem.Detail ?? "El recurso no existe."),
                    _ => ("error", problem.Detail),
                };
            };
        });
        builder.Services.AddExceptionHandler<ProblemDetailsExceptionHandler>();

        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();

        builder.Services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.RequireHttpsMetadata = false;
                if (signingKey is null)
                {
                    var authority = configuration["Jwt:Authority"] ?? "http://localhost:5101";
                    options.MetadataAddress = $"{authority.TrimEnd('/')}/.well-known/openid-configuration";
                }

                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = configuration["Jwt:Issuer"] ?? "motoflow-identity",
                    ValidAudience = configuration["Jwt:Audience"] ?? "motoflow-api",
                    IssuerSigningKey = signingKey,
                    NameClaimType = "name",
                    RoleClaimType = "role",
                    ClockSkew = TimeSpan.FromMinutes(1),
                };
            });

        builder.Services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        builder.Services.AddOpenApi();
        builder.Services.AddHealthChecks();

        return builder;
    }

    public static WebApplication UseMotoFlowWebApi(this WebApplication app)
    {
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.Use(async (context, next) =>
        {
            var correlation = context.RequestServices.GetRequiredService<ICorrelationContext>();
            if (Guid.TryParse(context.Request.Headers[CorrelationHeader], out var incoming))
            {
                correlation.Use(incoming);
            }

            context.Response.Headers[CorrelationHeader] = correlation.CorrelationId.ToString();
            var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Request");
            using (logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = correlation.CorrelationId }))
            {
                await next(context);
            }
        });
        app.UseAuthentication();
        app.UseAuthorization();

        if (app.Configuration.GetValue("OpenApi:Enabled", app.Environment.IsDevelopment()))
        {
            app.MapOpenApi().AllowAnonymous();
            app.MapScalarApiReference().AllowAnonymous();
        }

        app.MapHealthChecks("/health").AllowAnonymous();

        return app;
    }
}
