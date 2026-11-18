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

public sealed record QuotationRequest(Guid CustomerId, Guid UnitId, IReadOnlyList<QuotationItemRequest>? Items, DiscountRequest? Discount);

public sealed record CancelRequest(string? Reason);

public sealed record SaleRequest(Guid ReservationId, PaymentMethod PaymentMethod, string? PaymentReference);

public sealed record DeliverRequest(string? Notes);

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

        quotations.MapGet("/", async ([AsParameters] PageQuery page, string? status, Guid? customerId, string? search, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListQuotationsQuery(page.ToRequest(), new QuotationFilter(status, customerId, search)), ct)));

        quotations.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken ct) =>
            await sender.Send(new GetQuotationQuery(id), ct) is { } quotation ? Results.Ok(quotation) : throw SalesErrors.QuotationNotFound());

        quotations.MapPost("/", async (QuotationRequest request, ISender sender, CancellationToken ct) =>
        {
            var items = (request.Items ?? []).Select(i => new QuotationItemDraft(i.Description, i.Quantity, i.UnitPrice)).ToList();
            var discount = request.Discount ?? new DiscountRequest(DiscountType.None, 0);
            var id = await sender.Send(new CreateQuotationCommand(request.CustomerId, request.UnitId, items, discount.Type, discount.Value), ct);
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

        reservations.MapGet("/", async ([AsParameters] PageQuery page, string? status, Guid? customerId, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListReservationsQuery(page.ToRequest(), new ReservationFilter(status, customerId)), ct)));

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

        sales.MapGet("/", async ([AsParameters] PageQuery page, string? status, Guid? customerId, string? search, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new ListSalesQuery(page.ToRequest(), new SaleFilter(status, customerId, search)), ct)));

        sales.MapGet("/summary", async (ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(new GetSalesSummaryQuery(), ct)));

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
}
