using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Web;
using MotoFlow.Sales.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Api;

public sealed record ProspectRequest(string FullName, string Phone, string? Email, string? Interest);

public sealed record CustomerRequest(string FullName, string DocumentId, string Phone, string? Email, string? Interest);

public sealed record ContactRequest(string FullName, string Phone, string? Email, string? Interest);

public sealed record ConvertRequest(string DocumentId);

public sealed record QuotationItemRequest(string Description, int Quantity, decimal UnitPrice);

public sealed record DiscountRequest(DiscountType Type, decimal Value);

public sealed record QuotationRequest(
    Guid CustomerId,
    Guid UnitId,
    IReadOnlyList<QuotationItemRequest>? Items,
    DiscountRequest? Discount,
    Guid? OpportunityId,
    Guid? SellerId);

public sealed record CancelRequest(string? Reason);

public sealed record SaleRequest(Guid ReservationId, PaymentMethod PaymentMethod, string? PaymentReference);

public sealed record DeliverRequest(string? Notes);

public sealed record OpportunityRequest(
    Guid CustomerId,
    Guid? SellerId,
    LeadSource Source,
    string Interest,
    decimal? Budget,
    PaymentPreference? PaymentPreference);

public sealed record OpportunityProfileRequest(LeadSource Source, string Interest, decimal? Budget, PaymentPreference? PaymentPreference);

public sealed record StageRequest(OpportunityStage Stage);

public sealed record ActivityRequest(ActivityType Type, string Notes, DateTime? OccurredAt);

public sealed record ReassignRequest(Guid SellerId);

public sealed record LoseRequest(string? Reason);

public static class Endpoints
{
    public static void MapCustomerEndpoints(this WebApplication app)
    {
        var customers = app.MapGroup("/api/v1/customers").WithTags("Clientes")
            .RequireRoles(Roles.Admin, Roles.Sales, Roles.Receptionist);

        customers.MapGet("/", async ([AsParameters] PageQuery page, string? search, string? type, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListCustomersQuery(page.ToRequest(), search, type), ct)));

        customers.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetCustomerQuery(id), ct) is { } customer ? Results.Ok(customer) : throw SalesErrors.CustomerNotFound());

        customers.MapGet("/{id:guid}/history", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetCustomerHistoryQuery(id), ct) is { } history ? Results.Ok(history) : throw SalesErrors.CustomerNotFound());

        customers.MapPost("/", async (CustomerRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(
                new RegisterCustomerCommand(request.FullName, request.DocumentId, request.Phone, request.Email, request.Interest), ct);
            return Results.Created($"/api/v1/customers/{id}", await sender.Send(new GetCustomerQuery(id), ct));
        });

        customers.MapPost("/prospects", async (ProspectRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new RegisterProspectCommand(request.FullName, request.Phone, request.Email, request.Interest), ct);
            return Results.Created($"/api/v1/customers/{id}", await sender.Send(new GetCustomerQuery(id), ct));
        }).RequireRoles(Roles.Admin, Roles.Sales);

        customers.MapPatch("/{id:guid}", async (Guid id, ContactRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new UpdateCustomerContactCommand(id, request.FullName, request.Phone, request.Email, request.Interest), ct);
            return Results.Ok(await sender.Send(new GetCustomerQuery(id), ct));
        });

        customers.MapPost("/{id:guid}/convert", async (Guid id, ConvertRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new ConvertProspectCommand(id, request.DocumentId), ct);
            return Results.Ok(await sender.Send(new GetCustomerQuery(id), ct));
        }).RequireRoles(Roles.Admin, Roles.Sales);
    }

    public static void MapQuotationEndpoints(this WebApplication app)
    {
        var quotations = app.MapGroup("/api/v1/quotations").WithTags("Cotizaciones").RequireRoles(Roles.Admin, Roles.Sales);

        quotations.MapGet("/", async (
                [AsParameters] PageQuery page,
                string? status,
                Guid? customerId,
                string? search,
                Guid? sellerId,
                Guid? opportunityId,
                ISender sender,
                CancellationToken ct) =>
            Results.Ok(await sender.Send(
                new ListQuotationsQuery(page.ToRequest(), new QuotationFilter(status, customerId, search, sellerId, opportunityId)), ct)));

        quotations.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetQuotationQuery(id), ct) is { } quotation ? Results.Ok(quotation) : throw SalesErrors.QuotationNotFound());

        quotations.MapPost("/", async (QuotationRequest request, ISender sender, CancellationToken ct) =>
        {
            var items = (request.Items ?? []).Select(i => new QuotationItemDraft(i.Description, i.Quantity, i.UnitPrice)).ToList();
            var discount = request.Discount ?? new DiscountRequest(DiscountType.None, 0);
            var id = await sender.Send(
                new CreateQuotationCommand(
                    request.CustomerId, request.UnitId, items, discount.Type, discount.Value, request.OpportunityId, request.SellerId),
                ct);
            return Results.Created($"/api/v1/quotations/{id}", await sender.Send(new GetQuotationQuery(id), ct));
        });

        quotations.MapPost("/{id:guid}/send", async (Guid id, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new SendQuotationCommand(id), ct);
            return Results.Ok(await sender.Send(new GetQuotationQuery(id), ct));
        });

        quotations.MapPost("/{id:guid}/accept", async (Guid id, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new AcceptQuotationCommand(id), ct);
            return Results.Ok(await sender.Send(new GetQuotationQuery(id), ct));
        });

        quotations.MapPost("/{id:guid}/reject", async (Guid id, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new RejectQuotationCommand(id), ct);
            return Results.Ok(await sender.Send(new GetQuotationQuery(id), ct));
        });
    }

    public static void MapReservationEndpoints(this WebApplication app)
    {
        var reservations = app.MapGroup("/api/v1/reservations").WithTags("Reservas").RequireRoles(Roles.Admin, Roles.Sales);

        reservations.MapGet("/", async ([AsParameters] PageQuery page, string? status, Guid? customerId, Guid? sellerId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListReservationsQuery(page.ToRequest(), new ReservationFilter(status, customerId, sellerId)), ct)));

        reservations.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetReservationQuery(id), ct) is { } reservation ? Results.Ok(reservation) : throw SalesErrors.ReservationNotFound());

        reservations.MapPost("/{id:guid}/cancel", async (Guid id, CancelRequest? request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new CancelReservationCommand(id, request?.Reason), ct);
            return Results.Ok(await sender.Send(new GetReservationQuery(id), ct));
        });
    }

    public static void MapSaleEndpoints(this WebApplication app)
    {
        var sales = app.MapGroup("/api/v1/sales").WithTags("Ventas").RequireRoles(Roles.Admin, Roles.Sales);

        sales.MapGet("/", async (
                [AsParameters] PageQuery page, string? status, Guid? customerId, string? search, Guid? sellerId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListSalesQuery(page.ToRequest(), new SaleFilter(status, customerId, search, sellerId)), ct)));

        sales.MapGet("/summary", async (Guid? sellerId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new GetSalesSummaryQuery(sellerId), ct)));

        sales.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetSaleQuery(id), ct) is { } sale ? Results.Ok(sale) : throw SalesErrors.SaleNotFound());

        sales.MapPost("/", async (SaleRequest request, ISender sender, CancellationToken ct) =>
        {
            var id = await sender.Send(new ConfirmSaleCommand(request.ReservationId, request.PaymentMethod, request.PaymentReference), ct);
            return Results.Created($"/api/v1/sales/{id}", await sender.Send(new GetSaleQuery(id), ct));
        });

        sales.MapPost("/{id:guid}/deliver", async (Guid id, DeliverRequest? request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new DeliverSaleCommand(id, request?.Notes), ct);
            return Results.Ok(await sender.Send(new GetSaleQuery(id), ct));
        });

        sales.MapPost("/{id:guid}/cancel", async (Guid id, CancelRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new CancelSaleCommand(id, request.Reason ?? string.Empty), ct);
            return Results.Ok(await sender.Send(new GetSaleQuery(id), ct));
        });
    }

    public static void MapOpportunityEndpoints(this WebApplication app)
    {
        var opportunities = app.MapGroup("/api/v1/opportunities").WithTags("Oportunidades").RequireRoles(Roles.Admin, Roles.Sales);

        opportunities.MapGet("/", async (
                [AsParameters] PageQuery page,
                string? stage,
                Guid? sellerId,
                Guid? customerId,
                bool? open,
                string? search,
                ISender sender,
                CancellationToken ct) =>
            Results.Ok(await sender.Send(
                new ListOpportunitiesQuery(page.ToRequest(), new OpportunityFilter(stage, sellerId, customerId, open ?? false, search)), ct)));

        opportunities.MapGet("/pipeline", async (Guid? sellerId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new GetPipelineQuery(sellerId), ct)));

        opportunities.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetOpportunityQuery(id), ct) is { } opportunity ? Results.Ok(opportunity) : throw SalesErrors.OpportunityNotFound());

        opportunities.MapPost("/", async (OpportunityRequest request, ISender sender, CancellationToken ct) =>
        {
            var profile = new OpportunityProfile(
                request.Source, request.Interest, request.Budget, request.PaymentPreference ?? PaymentPreference.Undecided);
            var id = await sender.Send(new OpenOpportunityCommand(request.CustomerId, request.SellerId, profile), ct);
            return Results.Created($"/api/v1/opportunities/{id}", await sender.Send(new GetOpportunityQuery(id), ct));
        });

        opportunities.MapPatch("/{id:guid}", async (Guid id, OpportunityProfileRequest request, ISender sender, CancellationToken ct) =>
        {
            var profile = new OpportunityProfile(
                request.Source, request.Interest, request.Budget, request.PaymentPreference ?? PaymentPreference.Undecided);
            await sender.Send(new UpdateOpportunityCommand(id, profile), ct);
            return Results.Ok(await sender.Send(new GetOpportunityQuery(id), ct));
        });

        opportunities.MapPost("/{id:guid}/stage", async (Guid id, StageRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new MoveOpportunityCommand(id, request.Stage), ct);
            return Results.Ok(await sender.Send(new GetOpportunityQuery(id), ct));
        });

        opportunities.MapPost("/{id:guid}/activities", async (Guid id, ActivityRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new LogActivityCommand(id, request.Type, request.Notes, request.OccurredAt), ct);
            return Results.Ok(await sender.Send(new GetOpportunityQuery(id), ct));
        });

        opportunities.MapPost("/{id:guid}/reassign", async (Guid id, ReassignRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new ReassignOpportunityCommand(id, request.SellerId), ct);
            return Results.Ok(await sender.Send(new GetOpportunityQuery(id), ct));
        }).RequireRoles(Roles.Admin);

        opportunities.MapPost("/{id:guid}/lose", async (Guid id, LoseRequest request, ISender sender, CancellationToken ct) =>
        {
            await sender.Send(new LoseOpportunityCommand(id, request.Reason ?? string.Empty), ct);
            return Results.Ok(await sender.Send(new GetOpportunityQuery(id), ct));
        });
    }

    public static void MapSellerEndpoints(this WebApplication app)
    {
        var sellers = app.MapGroup("/api/v1/sellers").WithTags("Vendedores").RequireRoles(Roles.Admin, Roles.Sales);

        sellers.MapGet("/", async (bool? includeInactive, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListSellersQuery(includeInactive ?? false), ct)));
    }
}
