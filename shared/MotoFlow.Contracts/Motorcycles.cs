namespace MotoFlow.Contracts.Motorcycles;

public static class MotorcycleQueues
{
    public const string ReserveUnit = "motorcycle-reserve-unit";
    public const string ReleaseUnit = "motorcycle-release-unit";
    public const string MarkUnitAsSold = "motorcycle-mark-unit-as-sold";
    public const string DeliverUnit = "motorcycle-deliver-unit";
}

public sealed record ReserveUnit(Guid UnitId, Guid ReservationId, Guid CustomerId) : IntegrationCommand;

public sealed record ReleaseUnit(Guid UnitId, Guid? ReservationId, Guid? SaleId, string Reason) : IntegrationCommand;

public sealed record MarkUnitAsSold(Guid UnitId, Guid ReservationId, Guid SaleId, Guid CustomerId) : IntegrationCommand;

public sealed record DeliverUnit(Guid UnitId, Guid SaleId, Guid CustomerId, string CustomerName) : IntegrationCommand;

public sealed record MotorcycleReserved(Guid UnitId, Guid ReservationId, string? Vin) : IntegrationEvent;

public sealed record MotorcycleReservationRejected(Guid UnitId, Guid ReservationId, string Reason) : IntegrationEvent;

public sealed record MotorcycleReleased(Guid UnitId, Guid? ReservationId, Guid? SaleId) : IntegrationEvent;

public sealed record MotorcycleSold(Guid UnitId, Guid SaleId, string? Vin) : IntegrationEvent;

public sealed record OwnerAssigned(
    Guid UnitId,
    string? Vin,
    string? SerialNumber,
    string Origin,
    string Brand,
    string Model,
    int Year,
    string Color,
    Guid OwnerId,
    string OwnerName,
    Guid? SaleId) : IntegrationEvent;
