using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Motorcycles.Application;

namespace MotoFlow.Motorcycles.Api;

public sealed record BrandRequest(string Name);

public sealed record ModelRequest(Guid BrandId, string Name, string? Category);

public sealed record VersionRequest(string Name, int EngineCc, decimal BasePrice);

public sealed record UnitRequest(Guid VersionId, string Vin, string Color, int Year, decimal? Price);

public sealed record ExternalMotorcycleRequest(
    string? Vin,
    string? SerialNumber,
    string Brand,
    string Model,
    int Year,
    string Color,
    Guid OwnerId,
    string OwnerName);

public static class Endpoints
{
    public static void MapCatalogEndpoints(this WebApplication app)
    {
        var brands = app.MapGroup("/api/v1/brands").WithTags("Catálogo");

        brands.MapGet("/", async (ISender sender, CancellationToken ct) => Results.Ok(await sender.Send(new ListBrandsQuery(), ct)));

        brands.MapPost("/", async (BrandRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new RegisterBrandCommand(request.Name), ct);
            var brand = (await sender.Send(new ListBrandsQuery(), ct)).Single(b => b.Id == id);
            return Results.Created($"/api/v1/brands/{id}", brand);
        }).RequireRoles(Roles.Admin);

        var models = app.MapGroup("/api/v1/models").WithTags("Catálogo");

        models.MapGet("/", async (Guid? brandId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListModelsQuery(brandId), ct)));

        models.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetModelQuery(id), ct) is { } model ? Results.Ok(model) : throw CatalogErrors.ModelNotFound());

        models.MapPost("/", async (ModelRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new RegisterModelCommand(request.BrandId, request.Name, request.Category), ct);
            return Results.Created($"/api/v1/models/{id}", await sender.Send(new GetModelQuery(id), ct));
        }).RequireRoles(Roles.Admin);

        models.MapPost("/{id:guid}/versions", async (Guid id, VersionRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new AddVersionCommand(id, request.Name, request.EngineCc, request.BasePrice), ct);
            return Results.Created($"/api/v1/models/{id}", await sender.Send(new GetModelQuery(id), ct));
        }).RequireRoles(Roles.Admin);
    }

    public static void MapUnitEndpoints(this WebApplication app)
    {
        var units = app.MapGroup("/api/v1/motorcycles").WithTags("Motos");

        units.MapGet("/", async (
                [AsParameters] PageQuery page,
                string? status,
                string? origin,
                Guid? versionId,
                Guid? ownerId,
                string? search,
                ISender sender,
                CancellationToken ct) =>
            Results.Ok(await sender.Send(
                new ListUnitsQuery(page.ToRequest(), new UnitFilter(status, origin, versionId, ownerId, search)), ct)));

        units.MapGet("/availability", async (ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new GetAvailabilityQuery(), ct)));

        units.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetUnitQuery(id), ct) is { } unit ? Results.Ok(unit) : throw UnitErrors.NotFound());

        units.MapGet("/by-identifier/{identifier}", async (string identifier, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetUnitByIdentifierQuery(identifier), ct) is { } unit ? Results.Ok(unit) : throw UnitErrors.NotFound());

        units.MapPost("/", async (UnitRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new RegisterUnitCommand(request.VersionId, request.Vin, request.Color, request.Year, request.Price), ct);
            return Results.Created($"/api/v1/motorcycles/{id}", await sender.Send(new GetUnitQuery(id), ct));
        }).RequireRoles(Roles.Admin);

        units.MapPost("/external", async (ExternalMotorcycleRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(
                new RegisterExternalMotorcycleCommand(
                    request.Vin, request.SerialNumber, request.Brand, request.Model, request.Year, request.Color,
                    request.OwnerId, request.OwnerName),
                ct);
            return Results.Created($"/api/v1/motorcycles/{id}", await sender.Send(new GetUnitQuery(id), ct));
        }).RequireRoles(Roles.Admin, Roles.Receptionist);
    }
}
