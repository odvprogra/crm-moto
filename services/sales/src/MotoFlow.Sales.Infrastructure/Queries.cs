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

internal abstract class SellerColumns
{
    public Guid SellerId { get; init; }
    public string SellerName { get; init; } = string.Empty;
    public Guid? OpportunityId { get; init; }

    protected SellerRefDto Seller => new(SellerId, SellerName);
}

internal abstract class UnitColumns : SellerColumns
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
        new(Id, Number, CustomerId, CustomerName, Seller, OpportunityId, UnitDescription, Total, Status, ValidUntil, CreatedAt);

    public QuotationDto ToDto(IReadOnlyList<QuotationItemDto> items) => new(
        Id, Number, CustomerId, CustomerName, Seller, OpportunityId, Unit, items, DiscountType, DiscountValue, Subtotal, DiscountAmount,
        Total, Status, ValidUntil, CreatedAt, SentAt, AcceptedAt, ClosedAt, ReservationId);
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
        Id, QuotationId, CustomerId, CustomerName, Seller, OpportunityId, Unit, Status, RequestedAt, ActivatedAt, ExpiresAt, ClosedAt,
        Reason, UnitReleasedAt);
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
        Id, Number, ReservationId, QuotationId, CustomerId, CustomerName, Seller, OpportunityId, Unit, Total, PaymentMethod,
        PaymentReference, Status, ConfirmedAt, ReadyForDeliveryAt, DeliveredAt, DeliveryNotes, OwnerAssignedAt, CancelledAt,
        CancelReason, UnitReleasedAt);
}

internal sealed class OpportunityRow
{
    public Guid Id { get; init; }
    public string Number { get; init; } = string.Empty;
    public Guid CustomerId { get; init; }
    public string CustomerName { get; init; } = string.Empty;
    public Guid SellerId { get; init; }
    public string SellerName { get; init; } = string.Empty;
    public string Source { get; init; } = string.Empty;
    public string Interest { get; init; } = string.Empty;
    public decimal? Budget { get; init; }
    public string PaymentPreference { get; init; } = string.Empty;
    public string Stage { get; init; } = string.Empty;
    public DateTime? QuotedAt { get; init; }
    public DateTime? FirstActivityAt { get; init; }
    public DateTime? NextActionAt { get; init; }
    public string? NextActionNote { get; init; }
    public Guid? SaleId { get; init; }
    public string? LostReasonCode { get; init; }
    public string? LostReason { get; init; }
    public DateTime? LastActivityAt { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public DateTime? ClosedAt { get; init; }

    private SellerRefDto Seller => new(SellerId, SellerName);

    public OpportunitySummaryDto ToSummary() => new(
        Id, Number, CustomerId, CustomerName, Seller, Source, Interest, Budget, PaymentPreference, Stage, LastActivityAt,
        FirstActivityAt, NextActionAt, NextActionNote, LostReasonCode, CreatedAt, UpdatedAt, ClosedAt);

    public OpportunityDto ToDto(IReadOnlyList<OpportunityActivityDto> activities, IReadOnlyList<QuotationSummaryDto> quotations) => new(
        Id, Number, CustomerId, CustomerName, Seller, Source, Interest, Budget, PaymentPreference, Stage, QuotedAt, FirstActivityAt,
        NextActionAt, NextActionNote, SaleId, LostReasonCode, LostReason, CreatedAt, UpdatedAt, ClosedAt, activities, quotations);
}

internal sealed class ActivityRow
{
    public Guid Id { get; init; }
    public string Type { get; init; } = string.Empty;
    public string Notes { get; init; } = string.Empty;
    public DateTime OccurredAt { get; init; }
    public Guid AuthorId { get; init; }
    public string AuthorName { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }

    public OpportunityActivityDto ToDto() => new(Id, Type, Notes, OccurredAt, new SellerRefDto(AuthorId, AuthorName), CreatedAt);
}

internal static class SalesColumns
{
    private const string Unit = "unit_id, unit_identifier, unit_description, unit_color, unit_price";
    private const string Seller = "seller_id, seller_name, opportunity_id";

    public const string Quotation = $"""
        id, number, customer_id, customer_name, {Seller}, {Unit}, discount_type, discount_value, subtotal, discount_amount,
        total, status, valid_until, created_at, sent_at, accepted_at, closed_at, reservation_id
        """;

    public const string Reservation = $"""
        id, quotation_id, customer_id, customer_name, {Seller}, {Unit}, status, requested_at, activated_at, expires_at,
        closed_at, reason, unit_released_at
        """;

    public const string Sale = $"""
        id, number, reservation_id, quotation_id, customer_id, customer_name, {Seller}, {Unit}, total, payment_method,
        payment_reference, status, confirmed_at, ready_for_delivery_at, delivered_at, delivery_notes, owner_assigned_at,
        cancelled_at, cancel_reason, unit_released_at
        """;

    public const string Opportunity = """
        o.id, o.number, o.customer_id, o.customer_name, o.seller_id, o.seller_name, o.source, o.interest, o.budget,
        o.payment_preference, o.stage, o.quoted_at, o.first_activity_at, o.next_action_at, o.next_action_note, o.sale_id,
        o.lost_reason_code, o.lost_reason, o.created_at, o.updated_at, o.closed_at,
        (SELECT max(a.occurred_at) FROM opportunity_activities a WHERE a.opportunity_id = o.id) AS last_activity_at
        """;
}

internal static class BoliviaCalendar
{
    private static readonly TimeSpan Offset = TimeSpan.FromHours(-4);

    public static DateTime MonthStartUtc(TimeProvider clock)
    {
        var localNow = clock.GetUtcNow().ToOffset(Offset);
        return new DateTimeOffset(localNow.Year, localNow.Month, 1, 0, 0, 0, Offset).UtcDateTime;
    }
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
        var opportunities = await connection.QueryAsync<OpportunityRow>(
            $"SELECT {SalesColumns.Opportunity} FROM opportunities o WHERE o.customer_id = @customerId ORDER BY o.created_at DESC", parameters);
        var quotations = await connection.QueryAsync<QuotationRow>(
            $"SELECT {SalesColumns.Quotation} FROM quotations WHERE customer_id = @customerId ORDER BY created_at DESC", parameters);
        var reservations = await connection.QueryAsync<ReservationRow>(
            $"SELECT {SalesColumns.Reservation} FROM reservations WHERE customer_id = @customerId ORDER BY requested_at DESC", parameters);
        var sales = await connection.QueryAsync<SaleRow>(
            $"SELECT {SalesColumns.Sale} FROM sales WHERE customer_id = @customerId ORDER BY confirmed_at DESC", parameters);

        return new CustomerHistoryDto(
            customer,
            opportunities.Select(o => o.ToSummary()).ToList(),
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

internal sealed class QuotationQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListQuotationsQuery, PagedList<QuotationSummaryDto>>,
    IRequestHandler<GetQuotationQuery, QuotationDto?>
{
    public async Task<PagedList<QuotationSummaryDto>> Handle(ListQuotationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR customer_id = @customerId)
              AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)
              AND (@opportunityId::uuid IS NULL OR opportunity_id = @opportunityId)
              AND (@search::text IS NULL OR number ILIKE @search OR customer_name ILIKE @search OR unit_description ILIKE @search)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            customerId = query.Filter.CustomerId,
            sellerId = query.Filter.SellerId,
            opportunityId = query.Filter.OpportunityId,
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

internal sealed class OpportunityQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListOpportunitiesQuery, PagedList<OpportunitySummaryDto>>,
    IRequestHandler<GetOpportunityQuery, OpportunityDto?>,
    IRequestHandler<GetPipelineQuery, IReadOnlyList<PipelineStageDto>>
{
    private static readonly string[] Stages = ["new", "contacted", "qualified", "test_drive", "quoted", "negotiation", "won", "lost"];

    public async Task<PagedList<OpportunitySummaryDto>> Handle(ListOpportunitiesQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@stage::text IS NULL OR o.stage = @stage)
              AND (@sellerId::uuid IS NULL OR o.seller_id = @sellerId)
              AND (@customerId::uuid IS NULL OR o.customer_id = @customerId)
              AND (NOT @openOnly OR o.stage NOT IN ('won', 'lost'))
              AND (@search::text IS NULL OR o.number ILIKE @search OR o.customer_name ILIKE @search OR o.interest ILIKE @search)
            """;
        var parameters = new
        {
            stage = query.Filter.Stage,
            sellerId = query.Filter.SellerId,
            customerId = query.Filter.CustomerId,
            openOnly = query.Filter.OpenOnly,
            search = Sql.Like(query.Filter.Search),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM opportunities o {filter}", parameters);
        var rows = await connection.QueryAsync<OpportunityRow>(
            $"SELECT {SalesColumns.Opportunity} FROM opportunities o {filter} ORDER BY o.updated_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<OpportunitySummaryDto>.Create(rows.Select(r => r.ToSummary()).ToList(), query.Page, total);
    }

    public async Task<OpportunityDto?> Handle(GetOpportunityQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var parameters = new { id = query.OpportunityId };
        var row = await connection.QuerySingleOrDefaultAsync<OpportunityRow>(
            $"SELECT {SalesColumns.Opportunity} FROM opportunities o WHERE o.id = @id", parameters);
        if (row is null)
        {
            return null;
        }

        var activities = await connection.QueryAsync<ActivityRow>(
            "SELECT id, type, notes, occurred_at, author_id, author_name, created_at FROM opportunity_activities WHERE opportunity_id = @id ORDER BY occurred_at DESC, created_at DESC",
            parameters);
        var quotations = await connection.QueryAsync<QuotationRow>(
            $"SELECT {SalesColumns.Quotation} FROM quotations WHERE opportunity_id = @id ORDER BY created_at DESC", parameters);
        return row.ToDto(activities.Select(a => a.ToDto()).ToList(), quotations.Select(q => q.ToSummary()).ToList());
    }

    public async Task<IReadOnlyList<PipelineStageDto>> Handle(GetPipelineQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = (await connection.QueryAsync<PipelineStageDto>("""
            SELECT stage, count(*)::int AS count, coalesce(sum(budget), 0) AS budget, 0 AS stalecount
            FROM opportunities
            WHERE (@sellerId::uuid IS NULL OR seller_id = @sellerId)
            GROUP BY stage
            """, new { sellerId = query.SellerId })).ToDictionary(r => r.Stage);
        return Stages.Select(stage => rows.GetValueOrDefault(stage) ?? new PipelineStageDto(stage, 0, 0)).ToList();
    }
}

internal sealed class SellerQueries(IDbConnectionFactory connections, TimeProvider clock) :
    IRequestHandler<ListSellersQuery, IReadOnlyList<SellerDto>>
{
    public async Task<IReadOnlyList<SellerDto>> Handle(ListSellersQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = await connection.QueryAsync<SellerDto>("""
            SELECT s.id, s.full_name AS fullname, s.is_active AS isactive,
              (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage NOT IN ('won', 'lost')) AS openopportunities,
              (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage = 'won' AND o.closed_at >= @monthStart) AS wonthismonth,
              (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage = 'lost' AND o.closed_at >= @monthStart) AS lostthismonth,
              (SELECT count(*)::int FROM sales v WHERE v.seller_id = s.id AND v.confirmed_at >= @monthStart AND v.status <> 'cancelled') AS salesthismonth,
              (SELECT coalesce(sum(v.total), 0) FROM sales v WHERE v.seller_id = s.id AND v.confirmed_at >= @monthStart AND v.status <> 'cancelled') AS revenuethismonth,
              (SELECT avg(extract(epoch FROM (o.first_activity_at - o.created_at)) / 60)::float8 FROM opportunities o
                WHERE o.seller_id = s.id AND o.created_at >= @monthStart AND o.first_activity_at IS NOT NULL) AS avgfirstresponseminutes,
              0 AS monthlytargetunits,
              0::numeric AS monthlytargetamount
            FROM sellers s
            WHERE @includeInactive OR s.is_active
            ORDER BY revenuethismonth DESC, s.full_name
            """, new { monthStart = BoliviaCalendar.MonthStartUtc(clock), includeInactive = query.IncludeInactive });
        return rows.ToList();
    }
}

internal sealed class SalesQueries(IDbConnectionFactory connections, TimeProvider clock) :
    IRequestHandler<ListReservationsQuery, PagedList<ReservationDto>>,
    IRequestHandler<GetReservationQuery, ReservationDto?>,
    IRequestHandler<ListSalesQuery, PagedList<SaleDto>>,
    IRequestHandler<GetSaleQuery, SaleDto?>,
    IRequestHandler<GetSalesSummaryQuery, SalesSummaryDto>
{
    public async Task<PagedList<ReservationDto>> Handle(ListReservationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR customer_id = @customerId)
              AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            customerId = query.Filter.CustomerId,
            sellerId = query.Filter.SellerId,
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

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
              AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)
              AND (@search::text IS NULL OR number ILIKE @search OR customer_name ILIKE @search OR unit_description ILIKE @search)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            customerId = query.Filter.CustomerId,
            sellerId = query.Filter.SellerId,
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
        await using var connection = await connections.OpenAsync(cancellationToken);
        return await connection.QuerySingleAsync<SalesSummaryDto>("""
            SELECT
              (SELECT count(*)::int FROM sales WHERE confirmed_at >= @monthStart AND status <> 'cancelled' AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS salesthismonth,
              (SELECT coalesce(sum(total), 0) FROM sales WHERE confirmed_at >= @monthStart AND status <> 'cancelled' AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS revenuethismonth,
              (SELECT count(*)::int FROM sales WHERE delivered_at >= @monthStart AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS deliveredthismonth,
              (SELECT count(*)::int FROM reservations WHERE status = 'active' AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS activereservations,
              (SELECT count(*)::int FROM quotations WHERE status IN ('created', 'sent') AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS openquotations,
              (SELECT count(*)::int FROM opportunities WHERE stage NOT IN ('won', 'lost') AND (@sellerId::uuid IS NULL OR seller_id = @sellerId)) AS openopportunities
            """, new { monthStart = BoliviaCalendar.MonthStartUtc(clock), sellerId = query.SellerId });
    }
}
