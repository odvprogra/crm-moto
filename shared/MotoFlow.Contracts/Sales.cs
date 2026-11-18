namespace MotoFlow.Contracts.Sales;

public sealed record ProspectRegistered(Guid CustomerId, string FullName, string Phone, string? Email) : IntegrationEvent;

public sealed record CustomerRegistered(Guid CustomerId, string FullName, string DocumentId, string Phone, string? Email) : IntegrationEvent;

public sealed record CustomerContactUpdated(Guid CustomerId, string FullName, string Phone, string? Email) : IntegrationEvent;

public sealed record QuotationSent(
    Guid QuotationId,
    string Number,
    Guid CustomerId,
    string MotorcycleDescription,
    decimal Total,
    DateTime ValidUntil) : IntegrationEvent;

public sealed record ReservationActivated(
    Guid ReservationId,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    DateTime ExpiresAt) : IntegrationEvent;

public sealed record ReservationExpired(Guid ReservationId, Guid CustomerId, Guid UnitId, string MotorcycleDescription) : IntegrationEvent;

public sealed record SaleConfirmed(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    decimal Total) : IntegrationEvent;

public sealed record MotorcycleDelivered(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    DateTime DeliveredAt) : IntegrationEvent;

public sealed record SaleCancelled(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    string Reason) : IntegrationEvent;
