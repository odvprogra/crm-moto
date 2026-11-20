using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Motorcycles.Application;

namespace MotoFlow.Motorcycles.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddMotorcycleServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddApplicationLayer(typeof(RegisterUnitCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<MotorcycleDbContext>(configuration);
        services.AddMotoFlowMessaging<MotorcycleDbContext>(configuration, "motorcycle", bus =>
        {
            bus.AddConsumer<ReserveUnitConsumer>().Endpoint(e => e.Name = MotorcycleQueues.ReserveUnit);
            bus.AddConsumer<ReleaseUnitConsumer>().Endpoint(e => e.Name = MotorcycleQueues.ReleaseUnit);
            bus.AddConsumer<MarkUnitAsSoldConsumer>().Endpoint(e => e.Name = MotorcycleQueues.MarkUnitAsSold);
            bus.AddConsumer<DeliverUnitConsumer>().Endpoint(e => e.Name = MotorcycleQueues.DeliverUnit);
        });

        services.AddScoped<IBrandRepository, BrandRepository>();
        services.AddScoped<IModelRepository, ModelRepository>();
        services.AddScoped<IUnitRepository, UnitRepository>();
        return services;
    }

    public static Task SeedMotorcyclesAsync(IServiceProvider services, CancellationToken cancellationToken) =>
        MotorcycleSeeder.SeedAsync(services, cancellationToken);
}

internal static class MotorcycleSeeder
{
    private sealed record SeedVersion(string Brand, string Model, string Category, string Version, int EngineCc, decimal Price, string VinPrefix, string[] Colors);

    private static readonly SeedVersion[] Catalog =
    [
        new("Kawasaki", "Ninja 400", "Deportiva", "ABS", 399, 52900m, "JKAEXK40ABN", ["Verde", "Negro", "Gris"]),
        new("Honda", "CB500X", "Adventure", "Estándar", 471, 61500m, "MLHPC64XAEN", ["Rojo", "Negro"]),
        new("KTM", "390 Adventure", "Adventure", "Estándar", 373, 58900m, "VBKJGA39ADV", ["Naranja", "Blanco"]),
        new("Yamaha", "MT-03", "Naked", "Estándar", 321, 45500m, "MH3RH13MT03", ["Azul", "Negro"]),
        new("Honda", "XR150L", "Trabajo", "Estándar", 149, 17900m, "MLHKD15XRLB", ["Rojo", "Blanco", "Negro"]),
    ];

    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var context = services.GetRequiredService<MotorcycleDbContext>();
        var demoData = services.GetRequiredService<IConfiguration>().GetValue("Seed:DemoData", false);
        if (!demoData || await context.Brands.AnyAsync(cancellationToken))
        {
            return;
        }

        var sender = services.GetRequiredService<ISender>();
        var brandIds = new Dictionary<string, Guid>();
        var serial = 100;

        foreach (var item in Catalog)
        {
            if (!brandIds.TryGetValue(item.Brand, out var brandId))
            {
                brandId = await sender.Send(new RegisterBrandCommand(item.Brand), cancellationToken);
                brandIds[item.Brand] = brandId;
            }

            var modelId = await sender.Send(new RegisterModelCommand(brandId, item.Model, item.Category), cancellationToken);
            var versionId = await sender.Send(new AddVersionCommand(modelId, item.Version, item.EngineCc, item.Price), cancellationToken);

            foreach (var color in item.Colors)
            {
                serial++;
                var vin = $"{item.VinPrefix}{serial:D6}";
                await sender.Send(new RegisterUnitCommand(versionId, vin, color, 2026, null), cancellationToken);
            }
        }
    }
}
