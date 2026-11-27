namespace MotoFlow.Contracts.Sales;

public sealed record ProspectRegistered(Guid CustomerId, string FullName, string Phone, string? Email) : IntegrationEvent;

public sealed record CustomerRegistered(Guid CustomerId, string FullName, string DocumentId, string Phone, string? Email) : IntegrationEvent;

public sealed record CustomerContactUpdated(Guid CustomerId, string FullName, string Phone, string? Email) : IntegrationEvent;

public sealed record OpportunityAssigned(
    Guid OpportunityId,
    string Number,
    string CustomerName,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record OpportunityFollowUpDue(
    Guid OpportunityId,
    string Number,
    Guid CustomerId,
    string CustomerName,
    string Note,
    DateTime DueAt,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record QuotationSent(
    Guid QuotationId,
    string Number,
    Guid CustomerId,
    string MotorcycleDescription,
    decimal Total,
    DateTime ValidUntil,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record ReservationActivated(
    Guid ReservationId,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    DateTime ExpiresAt,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record ReservationExpired(
    Guid ReservationId,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record ReservationRejected(
    Guid ReservationId,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    string Reason,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record SaleConfirmed(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    decimal Total,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record MotorcycleDelivered(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    DateTime DeliveredAt,
    Guid SellerId,
    string SellerName) : IntegrationEvent;

public sealed record SaleCancelled(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    string Reason,
    Guid SellerId,
    string SellerName) : IntegrationEvent;
