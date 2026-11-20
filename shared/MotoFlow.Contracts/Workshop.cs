namespace MotoFlow.Contracts.Workshop;

public sealed record ServiceOrderCreated(
    Guid ServiceOrderId,
    string Number,
    Guid MotorcycleId,
    string MotorcycleIdentifier,
    string MotorcycleDescription,
    Guid OwnerId,
    string OwnerName) : IntegrationEvent;

public sealed record TechnicianAssigned(Guid ServiceOrderId, string Number, Guid TechnicianId, string TechnicianName) : IntegrationEvent;

public sealed record ServiceOrderStatusChanged(
    Guid ServiceOrderId,
    string Number,
    Guid OwnerId,
    string MotorcycleDescription,
    string FromStatus,
    string ToStatus) : IntegrationEvent;

public sealed record PartRequested(Guid ServiceOrderId, Guid PartUsageId, Guid PartId, int Quantity) : IntegrationEvent;

public sealed record UsedPart(Guid PartUsageId, int QuantityUsed);

public sealed record ServiceCompleted(
    Guid ServiceOrderId,
    string Number,
    Guid OwnerId,
    string MotorcycleDescription,
    IReadOnlyList<UsedPart> Parts) : IntegrationEvent;

public sealed record ServiceOrderDelivered(Guid ServiceOrderId, string Number, Guid OwnerId, string MotorcycleDescription) : IntegrationEvent;

public sealed record ServiceOrderCancelled(
    Guid ServiceOrderId,
    string Number,
    Guid OwnerId,
    string MotorcycleDescription,
    string Reason) : IntegrationEvent;
