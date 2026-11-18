using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Workshop.Application;

namespace MotoFlow.Workshop.Api;

public sealed record CreateOrderRequest(Guid MotorcycleId, string Reason, int MileageKm);

public sealed record AssignTechnicianRequest(Guid TechnicianId);

public sealed record DiagnosisRequest(string Description);

public sealed record WorkItemRequest(string Description, decimal LaborCost);

public sealed record ObservationRequest(string Text);

public sealed record PartRequest(Guid PartId, int Quantity);

public sealed record PartUsageRequest(int QuantityUsed);

public sealed record NotesRequest(string? Notes);

public sealed record ReasonRequest(string? Reason);

public static class Endpoints
{
    private static readonly string[] WorkshopStaff = [Roles.Admin, Roles.Receptionist, Roles.Technician, Roles.WorkshopManager];
    private static readonly string[] TechnicalStaff = [Roles.Admin, Roles.Technician, Roles.WorkshopManager];
    private static readonly string[] Supervisors = [Roles.Admin, Roles.WorkshopManager];
    private static readonly string[] FrontDesk = [Roles.Admin, Roles.Receptionist];

    public static void MapServiceOrderEndpoints(this WebApplication app)
    {
        var orders = app.MapGroup("/api/v1/service-orders").WithTags("Órdenes de servicio").RequireRoles(WorkshopStaff);

        orders.MapGet("/", async (
                [AsParameters] PageQuery page, string? status, Guid? technicianId, bool? active, string? search,
                ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(
                new ListServiceOrdersQuery(page.ToRequest(), new OrderFilter(status, technicianId, active ?? false, search)), ct)));

        orders.MapGet("/summary", async (ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new GetWorkshopSummaryQuery(), ct)));

        orders.MapGet("/eligible-motorcycles", async (string? search, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new SearchWorkshopMotorcyclesQuery(search), ct)));

        orders.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetServiceOrderQuery(id), ct) is { } order ? Results.Ok(order) : throw WorkshopErrors.OrderNotFound());

        orders.MapPost("/", async (CreateOrderRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new CreateServiceOrderCommand(request.MotorcycleId, request.Reason, request.MileageKm), ct);
            return Results.Created($"/api/v1/service-orders/{id}", await sender.Send(new GetServiceOrderQuery(id), ct));
        }).RequireRoles(FrontDesk);

        orders.MapPost("/{id:guid}/assign-technician", (Guid id, AssignTechnicianRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new AssignTechnicianCommand(id, r.TechnicianId), ct)).RequireRoles(Supervisors);

        orders.MapPost("/{id:guid}/diagnosis", (Guid id, DiagnosisRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new RegisterDiagnosisCommand(id, r.Description), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/start", (Guid id, ISender s, CancellationToken ct) =>
            Execute(s, id, new StartWorkCommand(id), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/work-items", (Guid id, WorkItemRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new AddWorkItemCommand(id, r.Description, r.LaborCost), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/observations", (Guid id, ObservationRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new AddObservationCommand(id, r.Text), ct));

        orders.MapPost("/{id:guid}/parts", (Guid id, PartRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new RequestPartCommand(id, r.PartId, r.Quantity), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/parts/{partUsageId:guid}/usage", (Guid id, Guid partUsageId, PartUsageRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new RegisterPartUsageCommand(id, partUsageId, r.QuantityUsed), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/send-to-quality-control", (Guid id, ISender s, CancellationToken ct) =>
            Execute(s, id, new SendToQualityControlCommand(id), ct)).RequireRoles(TechnicalStaff);

        orders.MapPost("/{id:guid}/approve-quality-control", (Guid id, NotesRequest? r, ISender s, CancellationToken ct) =>
            Execute(s, id, new ApproveQualityControlCommand(id, r?.Notes), ct)).RequireRoles(Supervisors);

        orders.MapPost("/{id:guid}/reject-quality-control", (Guid id, NotesRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new RejectQualityControlCommand(id, r.Notes ?? string.Empty), ct)).RequireRoles(Supervisors);

        orders.MapPost("/{id:guid}/deliver", (Guid id, ISender s, CancellationToken ct) =>
            Execute(s, id, new DeliverServiceOrderCommand(id), ct)).RequireRoles(FrontDesk);

        orders.MapPost("/{id:guid}/cancel", (Guid id, ReasonRequest r, ISender s, CancellationToken ct) =>
            Execute(s, id, new CancelServiceOrderCommand(id, r.Reason ?? string.Empty), ct)).RequireRoles(Supervisors);
    }

    public static void MapWorkshopSupportEndpoints(this WebApplication app)
    {
        app.MapGet("/api/v1/technicians", async (ISender sender, CancellationToken ct) =>
                Results.Ok(await sender.Send(new ListTechniciansQuery(), ct)))
            .WithTags("Técnicos")
            .RequireRoles(WorkshopStaff);

        app.MapGet("/api/v1/maintenance-records", async (
                [AsParameters] PageQuery page, Guid? motorcycleId, string? identifier, ISender sender, CancellationToken ct) =>
            {
                if (motorcycleId is null && string.IsNullOrWhiteSpace(identifier))
                {
                    throw new FluentValidation.ValidationException(
                        "Datos inválidos",
                        [new FluentValidation.Results.ValidationFailure("identifier", "Indica el VIN, el número de serie o la moto.")]);
                }

                return Results.Ok(await sender.Send(new ListMaintenanceRecordsQuery(page.ToRequest(), motorcycleId, identifier), ct));
            })
            .WithTags("Historial de mantenimiento");
    }

    private static async Task<IResult> Execute(ISender sender, Guid orderId, IRequest command, CancellationToken ct)
    {
        await sender.Send(command, ct);
        return Results.Ok(await sender.Send(new GetServiceOrderQuery(orderId), ct));
    }
}
