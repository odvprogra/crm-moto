namespace MotoFlow.Contracts.Inventory;

public sealed record PartReserved(
    Guid ServiceOrderId,
    Guid PartUsageId,
    Guid ReservationId,
    Guid PartId,
    string PartCode,
    string PartName,
    int Quantity,
    decimal UnitPrice) : IntegrationEvent;

public sealed record PartReservationPending(
    Guid ServiceOrderId,
    Guid PartUsageId,
    Guid ReservationId,
    Guid PartId,
    string PartCode,
    string PartName,
    int Quantity,
    int Available,
    decimal UnitPrice) : IntegrationEvent;

public sealed record PartConsumed(Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, int Quantity) : IntegrationEvent;

public sealed record PartReservationReleased(Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, int Quantity) : IntegrationEvent;

public sealed record LowStockDetected(Guid PartId, string PartCode, string PartName, int Available, int MinimumStock) : IntegrationEvent;
