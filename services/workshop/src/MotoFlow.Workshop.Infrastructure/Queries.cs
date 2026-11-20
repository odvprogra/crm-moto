using Dapper;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Workshop.Application;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Infrastructure;

internal sealed class OrderRow
{
    public Guid Id { get; init; }
    public string Number { get; init; } = string.Empty;
    public Guid MotorcycleId { get; init; }
    public string MotorcycleIdentifier { get; init; } = string.Empty;
    public string MotorcycleDescription { get; init; } = string.Empty;
    public Guid OwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
    public string Reason { get; init; } = string.Empty;
    public int MileageKm { get; init; }
    public string Status { get; init; } = string.Empty;
    public Guid? TechnicianId { get; init; }
    public string? TechnicianName { get; init; }
    public string? Diagnosis { get; init; }
    public DateTime? DiagnosedAt { get; init; }
    public string? QualityNotes { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? CompletedAt { get; init; }
    public DateTime? DeliveredAt { get; init; }
    public DateTime? CancelledAt { get; init; }
    public string? CancelReason { get; init; }

    public ServiceOrderSummaryDto ToSummary() => new(
        Id, Number, MotorcycleId, MotorcycleIdentifier, MotorcycleDescription, OwnerId, OwnerName, Reason, Status,
        TechnicianId, TechnicianName, CreatedAt);
}

internal sealed class WorkItemRow
{
    public Guid Id { get; init; }
    public string Description { get; init; } = string.Empty;
    public decimal LaborCost { get; init; }
    public string CreatedBy { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
}

internal sealed class PartUsageRow
{
    public Guid Id { get; init; }
    public Guid PartId { get; init; }
    public string? PartCode { get; init; }
    public string? PartName { get; init; }
    public int QuantityRequested { get; init; }
    public int? QuantityUsed { get; init; }
    public decimal? UnitPrice { get; init; }
    public string Status { get; init; } = string.Empty;
    public DateTime RequestedAt { get; init; }

    public decimal Cost => Status == "released" ? 0 : (QuantityUsed ?? QuantityRequested) * (UnitPrice ?? 0);
}

internal sealed class ObservationRow
{
    public Guid Id { get; init; }
    public string Text { get; init; } = string.Empty;
    public string AuthorName { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
}

internal sealed class HistoryRow
{
    public string? FromStatus { get; init; }
    public string ToStatus { get; init; } = string.Empty;
    public string ChangedBy { get; init; } = string.Empty;
    public string? Note { get; init; }
    public DateTime ChangedAt { get; init; }
}

internal sealed class TechnicianRow
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public bool IsActive { get; init; }
    public int OrdersInProgress { get; init; }
    public int ActiveOrders { get; init; }
}

internal sealed class RecordRow
{
    public Guid Id { get; init; }
    public Guid ServiceOrderId { get; init; }
    public string OrderNumber { get; init; } = string.Empty;
    public Guid MotorcycleId { get; init; }
    public string MotorcycleIdentifier { get; init; } = string.Empty;
    public string MotorcycleDescription { get; init; } = string.Empty;
    public string OwnerName { get; init; } = string.Empty;
    public int MileageKm { get; init; }
    public string Reason { get; init; } = string.Empty;
    public string Diagnosis { get; init; } = string.Empty;
    public string[] Works { get; init; } = [];
    public string[] Parts { get; init; } = [];
    public string? TechnicianName { get; init; }
    public decimal Total { get; init; }
    public DateTime DeliveredAt { get; init; }
}

internal sealed class MotorcycleRow
{
    public Guid Id { get; init; }
    public string? Vin { get; init; }
    public string? SerialNumber { get; init; }
    public string Origin { get; init; } = string.Empty;
    public string Brand { get; init; } = string.Empty;
    public string Model { get; init; } = string.Empty;
    public int Year { get; init; }
    public string Color { get; init; } = string.Empty;
    public Guid OwnerId { get; init; }
    public string OwnerName { get; init; } = string.Empty;
}

internal sealed class StatusCountRow
{
    public string Status { get; init; } = string.Empty;
    public int Count { get; init; }
}

internal sealed class WorkshopQueries(IDbConnectionFactory connections, TechnicianWorkloadPolicy workloadPolicy) :
    IRequestHandler<ListServiceOrdersQuery, PagedList<ServiceOrderSummaryDto>>,
    IRequestHandler<GetServiceOrderQuery, ServiceOrderDto?>,
    IRequestHandler<GetWorkshopSummaryQuery, WorkshopSummaryDto>,
    IRequestHandler<ListTechniciansQuery, IReadOnlyList<TechnicianDto>>,
    IRequestHandler<ListMaintenanceRecordsQuery, PagedList<MaintenanceRecordDto>>,
    IRequestHandler<SearchWorkshopMotorcyclesQuery, IReadOnlyList<WorkshopMotorcycleDto>>
{
    private const string ClosedStatuses = "('delivered', 'cancelled')";

    private const string OrderColumns = """
        id, number, motorcycle_id, motorcycle_identifier, motorcycle_description, owner_id, owner_name, reason, mileage_km,
        status, technician_id, technician_name, diagnosis, diagnosed_at, quality_notes, created_at, completed_at, delivered_at,
        cancelled_at, cancel_reason
        """;

    public async Task<PagedList<ServiceOrderSummaryDto>> Handle(ListServiceOrdersQuery query, CancellationToken cancellationToken)
    {
        var filter = $"""
            WHERE (@status::text IS NULL OR status = @status)
              AND (@technicianId::uuid IS NULL OR technician_id = @technicianId)
              AND (@activeOnly = false OR status NOT IN {ClosedStatuses})
              AND (@search::text IS NULL OR number ILIKE @search OR motorcycle_identifier ILIKE @search
                   OR owner_name ILIKE @search OR motorcycle_description ILIKE @search)
            """;
        var parameters = new
        {
            status = query.Filter.Status,
            technicianId = query.Filter.TechnicianId,
            activeOnly = query.Filter.ActiveOnly,
            search = Sql.Like(query.Filter.Search),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM service_orders {filter}", parameters);
        var rows = await connection.QueryAsync<OrderRow>(
            $"SELECT {OrderColumns} FROM service_orders {filter} ORDER BY created_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<ServiceOrderSummaryDto>.Create(rows.Select(r => r.ToSummary()).ToList(), query.Page, total);
    }

    public async Task<ServiceOrderDto?> Handle(GetServiceOrderQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var parameters = new { id = query.ServiceOrderId };
        var order = await connection.QuerySingleOrDefaultAsync<OrderRow>($"SELECT {OrderColumns} FROM service_orders WHERE id = @id", parameters);
        if (order is null)
        {
            return null;
        }

        var workItems = (await connection.QueryAsync<WorkItemRow>(
            "SELECT id, description, labor_cost, created_by, created_at FROM work_items WHERE service_order_id = @id ORDER BY created_at",
            parameters)).ToList();
        var parts = (await connection.QueryAsync<PartUsageRow>("""
            SELECT id, part_id, part_code, part_name, quantity_requested, quantity_used, unit_price, status, requested_at
            FROM part_usages WHERE service_order_id = @id ORDER BY requested_at
            """, parameters)).ToList();
        var observations = await connection.QueryAsync<ObservationRow>(
            "SELECT id, text, author_name, created_at FROM observations WHERE service_order_id = @id ORDER BY created_at", parameters);
        var history = await connection.QueryAsync<HistoryRow>(
            "SELECT from_status, to_status, changed_by, note, changed_at FROM status_history WHERE service_order_id = @id ORDER BY changed_at",
            parameters);

        var laborTotal = workItems.Sum(w => w.LaborCost);
        var partsTotal = parts.Sum(p => p.Cost);

        return new ServiceOrderDto(
            order.Id, order.Number, order.MotorcycleId, order.MotorcycleIdentifier, order.MotorcycleDescription, order.OwnerId,
            order.OwnerName, order.Reason, order.MileageKm, order.Status, order.TechnicianId, order.TechnicianName, order.Diagnosis,
            order.DiagnosedAt, order.QualityNotes, laborTotal, partsTotal, laborTotal + partsTotal, order.CreatedAt, order.CompletedAt,
            order.DeliveredAt, order.CancelledAt, order.CancelReason,
            workItems.Select(w => new WorkItemDto(w.Id, w.Description, w.LaborCost, w.CreatedBy, w.CreatedAt)).ToList(),
            parts.Select(p => new PartUsageDto(
                p.Id, p.PartId, p.PartCode, p.PartName, p.QuantityRequested, p.QuantityUsed, p.UnitPrice, p.Status, p.RequestedAt)).ToList(),
            observations.Select(o => new ObservationDto(o.Id, o.Text, o.AuthorName, o.CreatedAt)).ToList(),
            history.Select(h => new StatusChangeDto(h.FromStatus, h.ToStatus, h.ChangedBy, h.Note, h.ChangedAt)).ToList());
    }

    public async Task<WorkshopSummaryDto> Handle(GetWorkshopSummaryQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var byStatus = (await connection.QueryAsync<StatusCountRow>(
            "SELECT status, count(*)::int AS count FROM service_orders GROUP BY status ORDER BY status")).ToList();
        var recent = await connection.QueryAsync<OrderRow>(
            $"SELECT {OrderColumns} FROM service_orders ORDER BY created_at DESC LIMIT 5");

        var active = byStatus.Where(s => s.Status is not ("delivered" or "cancelled")).Sum(s => s.Count);
        return new WorkshopSummaryDto(
            active,
            byStatus.Select(s => new StatusCountDto(s.Status, s.Count)).ToList(),
            recent.Select(r => r.ToSummary()).ToList());
    }

    public async Task<IReadOnlyList<TechnicianDto>> Handle(ListTechniciansQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = await connection.QueryAsync<TechnicianRow>($"""
            SELECT t.id, t.full_name, t.is_active,
                   count(o.id) FILTER (WHERE o.status = 'in_progress')::int AS orders_in_progress,
                   count(o.id) FILTER (WHERE o.status NOT IN {ClosedStatuses})::int AS active_orders
            FROM technicians t LEFT JOIN service_orders o ON o.technician_id = t.id
            GROUP BY t.id, t.full_name, t.is_active
            ORDER BY t.is_active DESC, t.full_name
            """);
        return rows
            .Select(r => new TechnicianDto(r.Id, r.FullName, r.IsActive, r.OrdersInProgress, r.ActiveOrders, workloadPolicy.MaxOrdersInProgress))
            .ToList();
    }

    public async Task<PagedList<MaintenanceRecordDto>> Handle(ListMaintenanceRecordsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@motorcycleId::uuid IS NULL OR motorcycle_id = @motorcycleId)
              AND (@identifier::text IS NULL OR motorcycle_identifier = @identifier)
            """;
        var parameters = new
        {
            motorcycleId = query.MotorcycleId,
            identifier = query.Identifier?.Trim().ToUpperInvariant(),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM maintenance_records {filter}", parameters);
        var rows = await connection.QueryAsync<RecordRow>($"""
            SELECT id, service_order_id, order_number, motorcycle_id, motorcycle_identifier, motorcycle_description, owner_name,
                   mileage_km, reason, diagnosis, works, parts, technician_name, total, delivered_at
            FROM maintenance_records {filter}
            ORDER BY delivered_at DESC LIMIT @limit OFFSET @offset
            """, parameters);

        var items = rows.Select(r => new MaintenanceRecordDto(
            r.Id, r.ServiceOrderId, r.OrderNumber, r.MotorcycleId, r.MotorcycleIdentifier, r.MotorcycleDescription, r.OwnerName,
            r.MileageKm, r.Reason, r.Diagnosis, r.Works, r.Parts, r.TechnicianName, r.Total, r.DeliveredAt)).ToList();
        return PagedList<MaintenanceRecordDto>.Create(items, query.Page, total);
    }

    public async Task<IReadOnlyList<WorkshopMotorcycleDto>> Handle(SearchWorkshopMotorcyclesQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = await connection.QueryAsync<MotorcycleRow>("""
            SELECT id, vin, serial_number, origin, brand, model, year, color, owner_id, owner_name
            FROM motorcycles_ref
            WHERE @search::text IS NULL OR vin ILIKE @search OR serial_number ILIKE @search
                  OR owner_name ILIKE @search OR brand ILIKE @search OR model ILIKE @search
            ORDER BY updated_at DESC
            LIMIT 20
            """, new { search = Sql.Like(query.Search) });

        return rows.Select(r => new WorkshopMotorcycleDto(
            r.Id, r.Vin ?? r.SerialNumber ?? string.Empty, r.Vin, r.SerialNumber, r.Origin, $"{r.Brand} {r.Model} {r.Year}",
            r.Color, r.OwnerId, r.OwnerName)).ToList();
    }
}
