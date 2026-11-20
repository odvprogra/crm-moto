using System.Data.Common;
using Dapper;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Sales.Application;

namespace MotoFlow.Sales.Infrastructure;

internal sealed class CustomerRow
{
    public Guid Id { get; init; }
    public string Type { get; init; } = string.Empty;
    public string FullName { get; init; } = string.Empty;
    public string? DocumentId { get; init; }
    public string Phone { get; init; } = string.Empty;
    public string? Email { get; init; }
    public string? Interest { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }

    public CustomerDto ToDto() => new(Id, Type, FullName, DocumentId, Phone, Email, Interest, CreatedAt, UpdatedAt);
}

internal abstract class UnitColumns
{
    public Guid UnitId { get; init; }
    public string UnitIdentifier { get; init; } = string.Empty;
    public string UnitDescription { get; init; } = string.Empty;
    public string UnitColor { get; init; } = string.Empty;
    public decimal UnitPrice { get; init; }

    protected UnitSnapshotDto Unit => new(UnitId, UnitIdentifier, UnitDescription, UnitColor, UnitPrice);
}

internal sealed class QuotationRow : UnitColumns
{
    public Guid Id { get; init; }
    public string Number { get; init; } = string.Empty;
    public Guid CustomerId { get; init; }
    public string CustomerName { get; init; } = string.Empty;
    public string DiscountType { get; init; } = string.Empty;
    public decimal DiscountValue { get; init; }
    public decimal Subtotal { get; init; }
    public decimal DiscountAmount { get; init; }
    public decimal Total { get; init; }
    public string Status { get; init; } = string.Empty;
    public DateTime ValidUntil { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? SentAt { get; init; }
    public DateTime? AcceptedAt { get; init; }
    public DateTime? ClosedAt { get; init; }
    public Guid? ReservationId { get; init; }

    public QuotationSummaryDto ToSummary() =>
        new(Id, Number, CustomerId, CustomerName, UnitDescription, Total, Status, ValidUntil, CreatedAt);

    public QuotationDto ToDto(IReadOnlyList<QuotationItemDto> items) => new(
        Id, Number, CustomerId, CustomerName, Unit, items, DiscountType, DiscountValue, Subtotal, DiscountAmount, Total,
        Status, ValidUntil, CreatedAt, SentAt, AcceptedAt, ClosedAt, ReservationId);
}

internal sealed class ReservationRow : UnitColumns
{
    public Guid Id { get; init; }
    public Guid QuotationId { get; init; }
    public Guid CustomerId { get; init; }
    public string CustomerName { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public DateTime RequestedAt { get; init; }
    public DateTime? ActivatedAt { get; init; }
    public DateTime? ExpiresAt { get; init; }
    public DateTime? ClosedAt { get; init; }
    public string? Reason { get; init; }
    public DateTime? UnitReleasedAt { get; init; }

    public ReservationDto ToDto() => new(
        Id, QuotationId, CustomerId, CustomerName, Unit, Status, RequestedAt, ActivatedAt, ExpiresAt, ClosedAt, Reason, UnitReleasedAt);
}

internal sealed class SaleRow : UnitColumns
{
    public Guid Id { get; init; }
    public string Number { get; init; } = string.Empty;
    public Guid ReservationId { get; init; }
    public Guid QuotationId { get; init; }
    public Guid CustomerId { get; init; }
    public string CustomerName { get; init; } = string.Empty;
    public decimal Total { get; init; }
    public string PaymentMethod { get; init; } = string.Empty;
    public string PaymentReference { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public DateTime ConfirmedAt { get; init; }
    public DateTime? ReadyForDeliveryAt { get; init; }
    public DateTime? DeliveredAt { get; init; }
    public string? DeliveryNotes { get; init; }
    public DateTime? OwnerAssignedAt { get; init; }
    public DateTime? CancelledAt { get; init; }
    public string? CancelReason { get; init; }
    public DateTime? UnitReleasedAt { get; init; }

    public SaleDto ToDto() => new(
        Id, Number, ReservationId, QuotationId, CustomerId, CustomerName, Unit, Total, PaymentMethod, PaymentReference, Status,
        ConfirmedAt, ReadyForDeliveryAt, DeliveredAt, DeliveryNotes, OwnerAssignedAt, CancelledAt, CancelReason, UnitReleasedAt);
}

internal sealed class CustomerQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListCustomersQuery, PagedList<CustomerDto>>,
    IRequestHandler<GetCustomerQuery, CustomerDto?>,
    IRequestHandler<GetCustomerHistoryQuery, CustomerHistoryDto?>
{
    private const string Columns = "id, type, full_name, document_id, phone, email, interest, created_at, updated_at";

    public async Task<PagedList<CustomerDto>> Handle(ListCustomersQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@type::text IS NULL OR type = @type)
              AND (@search::text IS NULL OR full_name ILIKE @search OR document_id ILIKE @search
                   OR phone ILIKE @search OR email ILIKE @search)
            """;
        var parameters = new { type = query.Type, search = Sql.Like(query.Search), limit = query.Page.Size, offset = query.Page.Offset };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM customers {filter}", parameters);
        var rows = await connection.QueryAsync<CustomerRow>(
            $"SELECT {Columns} FROM customers {filter} ORDER BY full_name LIMIT @limit OFFSET @offset", parameters);
        return PagedList<CustomerDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<CustomerDto?> Handle(GetCustomerQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        return await FindAsync(connection, query.CustomerId);
    }

    public async Task<CustomerHistoryDto?> Handle(GetCustomerHistoryQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var customer = await FindAsync(connection, query.CustomerId);
        if (customer is null)
        {
            return null;
        }

        var parameters = new { customerId = query.CustomerId };
        var quotations = await connection.QueryAsync<QuotationRow>(
            $"SELECT {SalesColumns.Quotation} FROM quotations WHERE customer_id = @customerId ORDER BY created_at DESC", parameters);
        var reservations = await connection.QueryAsync<ReservationRow>(
            $"SELECT {SalesColumns.Reservation} FROM reservations WHERE customer_id = @customerId ORDER BY requested_at DESC", parameters);
        var sales = await connection.QueryAsync<SaleRow>(
            $"SELECT {SalesColumns.Sale} FROM sales WHERE customer_id = @customerId ORDER BY confirmed_at DESC", parameters);

        return new CustomerHistoryDto(
            customer,
            quotations.Select(q => q.ToSummary()).ToList(),
            reservations.Select(r => r.ToDto()).ToList(),
            sales.Select(s => s.ToDto()).ToList());
    }

    private static async Task<CustomerDto?> FindAsync(DbConnection connection, Guid id)
    {
        var row = await connection.QuerySingleOrDefaultAsync<CustomerRow>($"SELECT {Columns} FROM customers WHERE id = @id", new { id });
        return row?.ToDto();
    }
}

internal static class SalesColumns
{
    private const string UnitColumns = "unit_id, unit_identifier, unit_description, unit_color, unit_price";

    public const string Quotation = $"""
        id, number, customer_id, customer_name, {UnitColumns}, discount_type, discount_value, subtotal, discount_amount,
        total, status, valid_until, created_at, sent_at, accepted_at, closed_at, reservation_id
        """;

    public const string Reservation = $"""
        id, quotation_id, customer_id, customer_name, {UnitColumns}, status, requested_at, activated_at, expires_at,
        closed_at, reason, unit_released_at
        """;

    public const string Sale = $"""
        id, number, reservation_id, quotation_id, customer_id, customer_name, {UnitColumns}, total, payment_method,
        payment_reference, status, confirmed_at, ready_for_delivery_at, delivered_at, delivery_notes, owner_assigned_at,
        cancelled_at, cancel_reason, unit_released_at
        """;
}

internal sealed class QuotationQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListQuotationsQuery, PagedList<QuotationSummaryDto>>,
    IRequestHandler<GetQuotationQuery, QuotationDto?>
{
    public async Task<PagedList<QuotationSummaryDto>> Handle(ListQuotationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR customer_id = @customerId)
              AND (@search::text IS NULL OR number ILIKE @search OR customer_name ILIKE @search OR unit_description ILIKE @search)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            customerId = query.Filter.CustomerId,
            search = Sql.Like(query.Filter.Search),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM quotations {filter}", parameters);
        var rows = await connection.QueryAsync<QuotationRow>(
            $"SELECT {SalesColumns.Quotation} FROM quotations {filter} ORDER BY created_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<QuotationSummaryDto>.Create(rows.Select(r => r.ToSummary()).ToList(), query.Page, total);
    }

    public async Task<QuotationDto?> Handle(GetQuotationQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<QuotationRow>(
            $"SELECT {SalesColumns.Quotation} FROM quotations WHERE id = @id", new { id = query.QuotationId });
        if (row is null)
        {
            return null;
        }

        var items = await connection.QueryAsync<QuotationItemDto>(
            "SELECT id, description, quantity, unit_price AS unitprice, quantity * unit_price AS total FROM quotation_items WHERE quotation_id = @id ORDER BY description",
            new { id = query.QuotationId });
        return row.ToDto(items.ToList());
    }
}

internal sealed class SalesQueries(IDbConnectionFactory connections, TimeProvider clock) :
    IRequestHandler<ListReservationsQuery, PagedList<ReservationDto>>,
    IRequestHandler<GetReservationQuery, ReservationDto?>,
    IRequestHandler<ListSalesQuery, PagedList<SaleDto>>,
    IRequestHandler<GetSaleQuery, SaleDto?>,
    IRequestHandler<GetSalesSummaryQuery, SalesSummaryDto>
{
    private static readonly TimeSpan BoliviaOffset = TimeSpan.FromHours(-4);

    public async Task<PagedList<ReservationDto>> Handle(ListReservationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR customer_id = @customerId)
            """;
        var parameters = new { status = query.Filter.Status, customerId = query.Filter.CustomerId, limit = query.Page.Size, offset = query.Page.Offset };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM reservations {filter}", parameters);
        var rows = await connection.QueryAsync<ReservationRow>(
            $"SELECT {SalesColumns.Reservation} FROM reservations {filter} ORDER BY requested_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<ReservationDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<ReservationDto?> Handle(GetReservationQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<ReservationRow>(
            $"SELECT {SalesColumns.Reservation} FROM reservations WHERE id = @id", new { id = query.ReservationId });
        return row?.ToDto();
    }

    public async Task<PagedList<SaleDto>> Handle(ListSalesQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR customer_id = @customerId)
              AND (@search::text IS NULL OR number ILIKE @search OR customer_name ILIKE @search OR unit_description ILIKE @search)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            customerId = query.Filter.CustomerId,
            search = Sql.Like(query.Filter.Search),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM sales {filter}", parameters);
        var rows = await connection.QueryAsync<SaleRow>(
            $"SELECT {SalesColumns.Sale} FROM sales {filter} ORDER BY confirmed_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<SaleDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<SaleDto?> Handle(GetSaleQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<SaleRow>($"SELECT {SalesColumns.Sale} FROM sales WHERE id = @id", new { id = query.SaleId });
        return row?.ToDto();
    }

    public async Task<SalesSummaryDto> Handle(GetSalesSummaryQuery query, CancellationToken cancellationToken)
    {
        var localNow = clock.GetUtcNow().ToOffset(BoliviaOffset);
        var monthStart = new DateTimeOffset(localNow.Year, localNow.Month, 1, 0, 0, 0, BoliviaOffset).UtcDateTime;

        await using var connection = await connections.OpenAsync(cancellationToken);
        return await connection.QuerySingleAsync<SalesSummaryDto>("""
            SELECT
              (SELECT count(*)::int FROM sales WHERE confirmed_at >= @monthStart AND status <> 'cancelled') AS salesthismonth,
              (SELECT coalesce(sum(total), 0) FROM sales WHERE confirmed_at >= @monthStart AND status <> 'cancelled') AS revenuethismonth,
              (SELECT count(*)::int FROM sales WHERE delivered_at >= @monthStart) AS deliveredthismonth,
              (SELECT count(*)::int FROM reservations WHERE status = 'active') AS activereservations,
              (SELECT count(*)::int FROM quotations WHERE status IN ('created', 'sent')) AS openquotations
            """, new { monthStart });
    }
}
