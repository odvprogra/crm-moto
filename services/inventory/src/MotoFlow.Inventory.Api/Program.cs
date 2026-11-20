using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Inventory.Application;
using MotoFlow.Inventory.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.AddMotoFlowWebApi();
builder.Services.AddInventoryServices(builder.Configuration);
builder.Services.AddHealthChecks().AddDbContextCheck<InventoryDbContext>();

var app = builder.Build();
app.UseMotoFlowWebApi();

var parts = app.MapGroup("/api/v1/parts").WithTags("Repuestos")
    .RequireRoles(Roles.Admin, Roles.Technician, Roles.WorkshopManager);

parts.MapGet("/", async ([AsParameters] PageQuery page, string? search, bool? lowStock, ISender sender, CancellationToken ct) =>
    Results.Ok(await sender.Send(new ListPartsQuery(page.ToRequest(), search, lowStock ?? false), ct)));

parts.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
    await sender.Send(new GetPartQuery(id), ct) is { } part ? Results.Ok(part) : throw PartErrors.NotFound());

parts.MapPost("/", async (RegisterPartRequest request, ISender sender, CancellationToken ct) =>
{
    var id = await sender.Send(
        new RegisterPartCommand(request.Code, request.Name, request.UnitPrice, request.MinimumStock, request.InitialStock ?? 0), ct);
    return Results.Created($"/api/v1/parts/{id}", await sender.Send(new GetPartQuery(id), ct));
}).RequireRoles(Roles.Admin);

parts.MapPatch("/{id:guid}", async (Guid id, UpdatePartRequest request, ISender sender, CancellationToken ct) =>
{
    await sender.Send(new UpdatePartCommand(id, request.Name, request.UnitPrice, request.MinimumStock), ct);
    return Results.Ok(await sender.Send(new GetPartQuery(id), ct));
}).RequireRoles(Roles.Admin);

parts.MapPost("/{id:guid}/replenish", async (Guid id, ReplenishRequest request, ISender sender, CancellationToken ct) =>
{
    await sender.Send(new ReplenishStockCommand(id, request.Quantity, request.Reference), ct);
    return Results.Ok(await sender.Send(new GetPartQuery(id), ct));
}).RequireRoles(Roles.Admin, Roles.WorkshopManager);

await app.Services.MigrateDatabaseAsync<InventoryDbContext>(MotoFlow.Inventory.Infrastructure.DependencyInjection.SeedInventoryAsync);
await app.RunAsync();

internal sealed record RegisterPartRequest(string Code, string Name, decimal UnitPrice, int MinimumStock, int? InitialStock);

internal sealed record UpdatePartRequest(string Name, decimal UnitPrice, int MinimumStock);

internal sealed record ReplenishRequest(int Quantity, string? Reference);
