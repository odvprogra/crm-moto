using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Identity.Application;
using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddIdentityServices(this IServiceCollection services, IConfiguration configuration, SigningKeys keys)
    {
        services.AddApplicationLayer(typeof(LoginCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<IdentityDbContext>(configuration);
        services.AddMotoFlowMessaging<IdentityDbContext>(configuration, "identity");

        services.AddSingleton(keys);
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddSingleton<Application.IPasswordHasher, AspNetPasswordHasher>();
        services.AddSingleton<ITokenIssuer, JwtTokenIssuer>();
        return services;
    }

    public static Task SeedIdentityAsync(IServiceProvider services, CancellationToken cancellationToken) =>
        IdentitySeeder.SeedAsync(services, cancellationToken);
}

internal static class IdentitySeeder
{
    private static readonly (string Name, string Email, string[] Roles)[] DemoUsers =
    [
        ("Administrador MotoFlow", "admin@motoflow.local", [UserRoles.Admin]),
        ("Ana Rojas", "asesor@motoflow.local", [UserRoles.Sales]),
        ("Carla Méndez", "recepcion@motoflow.local", [UserRoles.Receptionist]),
        ("Jorge Vargas", "tecnico@motoflow.local", [UserRoles.Technician]),
        ("Luis Paredes", "tecnico2@motoflow.local", [UserRoles.Technician]),
        ("Rosa Quispe", "jefe@motoflow.local", [UserRoles.WorkshopManager]),
    ];

    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var context = services.GetRequiredService<IdentityDbContext>();
        if (await context.Users.AnyAsync(cancellationToken))
        {
            return;
        }

        var configuration = services.GetRequiredService<IConfiguration>();
        var sender = services.GetRequiredService<ISender>();

        if (!configuration.GetValue("Seed:DemoData", false))
        {
            await sender.Send(FirstAdministrator(configuration), cancellationToken);
            return;
        }

        var password = configuration["Seed:DemoPassword"] ?? "MotoFlow2026!";
        foreach (var (name, email, roles) in DemoUsers)
        {
            await sender.Send(new RegisterUserCommand(name, email, password, roles), cancellationToken);
        }
    }

    private static RegisterUserCommand FirstAdministrator(IConfiguration configuration)
    {
        var email = configuration["Seed:AdminEmail"];
        var password = configuration["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "There are no users yet. Set Seed:AdminEmail and Seed:AdminPassword to create the first administrator, " +
                "or Seed:DemoData=true to load the demo users.");
        }

        var name = configuration["Seed:AdminName"];
        return new RegisterUserCommand(string.IsNullOrWhiteSpace(name) ? "Administrador" : name, email, password, [UserRoles.Admin]);
    }
}
