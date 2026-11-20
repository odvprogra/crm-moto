using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Application;

public interface IServiceOrderRepository
{
    Task<ServiceOrder?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<string> NextNumberAsync(CancellationToken cancellationToken);
    void Add(ServiceOrder order);
}

public interface ITechnicianRepository
{
    Task<Technician?> GetAsync(Guid id, CancellationToken cancellationToken);
    void Add(Technician technician);
}

public interface IMotorcycleRefRepository
{
    Task<MotorcycleRef?> GetAsync(Guid id, CancellationToken cancellationToken);
    void Add(MotorcycleRef motorcycle);
}

public interface IMaintenanceRecordRepository
{
    void Add(MaintenanceRecord record);
}

public sealed record WorkItemDto(Guid Id, string Description, decimal LaborCost, string CreatedBy, DateTime CreatedAt);

public sealed record PartUsageDto(
    Guid Id,
    Guid PartId,
    string? PartCode,
    string? PartName,
    int QuantityRequested,
    int? QuantityUsed,
    decimal? UnitPrice,
    string Status,
    DateTime RequestedAt);

public sealed record ObservationDto(Guid Id, string Text, string AuthorName, DateTime CreatedAt);

public sealed record StatusChangeDto(string? FromStatus, string ToStatus, string ChangedBy, string? Note, DateTime ChangedAt);

public sealed record ServiceOrderSummaryDto(
    Guid Id,
    string Number,
    Guid MotorcycleId,
    string MotorcycleIdentifier,
    string MotorcycleDescription,
    Guid OwnerId,
    string OwnerName,
    string Reason,
    string Status,
    Guid? TechnicianId,
    string? TechnicianName,
    DateTime CreatedAt);

public sealed record ServiceOrderDto(
    Guid Id,
    string Number,
    Guid MotorcycleId,
    string MotorcycleIdentifier,
    string MotorcycleDescription,
    Guid OwnerId,
    string OwnerName,
    string Reason,
    int MileageKm,
    string Status,
    Guid? TechnicianId,
    string? TechnicianName,
    string? Diagnosis,
    DateTime? DiagnosedAt,
    string? QualityNotes,
    decimal LaborTotal,
    decimal PartsTotal,
    decimal Total,
    DateTime CreatedAt,
    DateTime? CompletedAt,
    DateTime? DeliveredAt,
    DateTime? CancelledAt,
    string? CancelReason,
    IReadOnlyList<WorkItemDto> WorkItems,
    IReadOnlyList<PartUsageDto> Parts,
    IReadOnlyList<ObservationDto> Observations,
    IReadOnlyList<StatusChangeDto> History);

public sealed record TechnicianDto(Guid Id, string FullName, bool IsActive, int OrdersInProgress, int ActiveOrders, int MaxOrdersInProgress);

public sealed record MaintenanceRecordDto(
    Guid Id,
    Guid ServiceOrderId,
    string OrderNumber,
    Guid MotorcycleId,
    string MotorcycleIdentifier,
    string MotorcycleDescription,
    string OwnerName,
    int MileageKm,
    string Reason,
    string Diagnosis,
    IReadOnlyList<string> Works,
    IReadOnlyList<string> Parts,
    string? TechnicianName,
    decimal Total,
    DateTime DeliveredAt);

public sealed record WorkshopMotorcycleDto(
    Guid Id,
    string Identifier,
    string? Vin,
    string? SerialNumber,
    string Origin,
    string Description,
    string Color,
    Guid OwnerId,
    string OwnerName);

public sealed record StatusCountDto(string Status, int Count);

public sealed record WorkshopSummaryDto(int ActiveOrders, IReadOnlyList<StatusCountDto> ByStatus, IReadOnlyList<ServiceOrderSummaryDto> RecentOrders);
