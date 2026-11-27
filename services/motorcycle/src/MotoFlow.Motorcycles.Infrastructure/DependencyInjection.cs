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
        services.AddSingleton<IDatasheetRenderer, QuestPdfDatasheetRenderer>();
        return services;
    }

    public static Task SeedMotorcyclesAsync(IServiceProvider services, CancellationToken cancellationToken) =>
        MotorcycleSeeder.SeedAsync(services, cancellationToken);
}

internal static class MotorcycleSeeder
{
    private sealed record SeedVersion(
        string Brand,
        string Model,
        string Category,
        string Version,
        int EngineCc,
        decimal Price,
        string VinPrefix,
        string[] Colors,
        TechnicalSpecsDto Specs);

    private static readonly SeedVersion[] Catalog =
    [
        new("Kawasaki", "Ninja 400", "Deportiva", "ABS", 399, 52900m, "JKAEXK40ABN", ["Verde", "Negro", "Gris"], new(
            "Bicilíndrico en paralelo, 4 tiempos, DOHC", 45m, 37m, "6 velocidades", "Inyección electrónica", "Líquida", "Eléctrico",
            "Disco de 310 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 150/60-17", 14m, 168m, 785, 190,
            "Frenos ABS de doble canal\nEmbrague asistido y antirrebote\nTablero con pantalla LCD y tacómetro analógico")),
        new("Honda", "CB500X", "Adventure", "Estándar", 471, 61500m, "MLHPC64XAEN", ["Rojo", "Negro"], new(
            "Bicilíndrico en paralelo, 4 tiempos, DOHC", 47m, 43m, "6 velocidades", "Inyección PGM-FI", "Líquida", "Eléctrico",
            "Doble disco de 296 mm con ABS", "Disco de 240 mm con ABS", "110/80-19 · 160/60-17", 17.7m, 199m, 830, 180,
            "Parabrisas regulable\nIluminación LED\nSuspensión delantera de largo recorrido")),
        new("KTM", "390 Adventure", "Adventure", "Estándar", 373, 58900m, "VBKJGA39ADV", ["Naranja", "Blanco"], new(
            "Monocilíndrico, 4 tiempos, DOHC", 43m, 37m, "6 velocidades", "Inyección electrónica", "Líquida", "Eléctrico",
            "Disco de 320 mm con ABS", "Disco de 230 mm con ABS", "100/90-19 · 130/80-17", 14.5m, 172m, 855, 170,
            "ABS con modo off-road\nControl de tracción\nTablero TFT a color")),
        new("Yamaha", "MT-03", "Naked", "Estándar", 321, 45500m, "MH3RH13MT03", ["Azul", "Negro"], new(
            "Bicilíndrico en paralelo, 4 tiempos, DOHC", 42m, 29.6m, "6 velocidades", "Inyección electrónica", "Líquida", "Eléctrico",
            "Disco de 298 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 140/70-17", 14m, 168m, 780, 180,
            "Horquilla invertida de 37 mm\nIluminación LED\nTablero digital")),
        new("Honda", "XR150L", "Trabajo", "Estándar", 149, 17900m, "MLHKD15XRLB", ["Rojo", "Blanco", "Negro"], new(
            "Monocilíndrico, 4 tiempos, OHC", 12.5m, 12.4m, "5 velocidades", "Carburador", "Aire", "Eléctrico y a patada",
            "Disco de 240 mm", "Tambor de 110 mm", "90/90-19 · 110/90-17", 12m, 129m, 825, 110,
            "Bajo consumo de combustible\nSuspensión para caminos de tierra\nParrilla trasera de carga")),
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
            await sender.Send(new UpdateVersionSpecsCommand(modelId, versionId, item.Specs), cancellationToken);

            foreach (var color in item.Colors)
            {
                serial++;
                var vin = $"{item.VinPrefix}{serial:D6}";
                await sender.Send(new RegisterUnitCommand(versionId, vin, color, 2026, null), cancellationToken);
            }
        }
    }
}
