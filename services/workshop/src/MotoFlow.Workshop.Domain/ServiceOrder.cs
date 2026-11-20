using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Workshop.Domain;

public enum ServiceOrderStatus
{
    Received,
    Diagnosis,
    InProgress,
    WaitingForParts,
    QualityControl,
    Ready,
    Delivered,
    Cancelled,
}

public enum PartUsageStatus
{
    Requested,
    Reserved,
    Pending,
    Consumed,
    Released,
}

public sealed class WorkItem : Entity
{
    private WorkItem()
    {
    }

    internal WorkItem(Guid serviceOrderId, string description, decimal laborCost, string createdBy, DateTime now)
    {
        ServiceOrderId = serviceOrderId;
        Description = Guard.Required(description, "service_order.work_description_required", "Describe el trabajo realizado.");
        LaborCost = Guard.NotNegative(laborCost, "service_order.invalid_labor_cost", "El costo de mano de obra no puede ser negativo.");
        CreatedBy = createdBy;
        CreatedAt = now;
    }

    public Guid ServiceOrderId { get; private set; }
    public string Description { get; private set; } = string.Empty;
    public decimal LaborCost { get; private set; }
    public string CreatedBy { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }
}

public sealed class PartUsage : Entity
{
    private PartUsage()
    {
    }

    internal PartUsage(Guid serviceOrderId, Guid partId, int quantity, string requestedBy, DateTime now)
    {
        ServiceOrderId = serviceOrderId;
        PartId = partId;
        QuantityRequested = Guard.Positive(quantity, "service_order.invalid_part_quantity", "La cantidad debe ser mayor a cero.");
        Status = PartUsageStatus.Requested;
        RequestedBy = requestedBy;
        RequestedAt = now;
    }

    public Guid ServiceOrderId { get; private set; }
    public Guid PartId { get; private set; }
    public string? PartCode { get; private set; }
    public string? PartName { get; private set; }
    public int QuantityRequested { get; private set; }
    public int? QuantityUsed { get; private set; }
    public decimal? UnitPrice { get; private set; }
    public PartUsageStatus Status { get; private set; }
    public Guid? ReservationId { get; private set; }
    public string RequestedBy { get; private set; } = string.Empty;
    public DateTime RequestedAt { get; private set; }

    public decimal Cost => Status == PartUsageStatus.Released ? 0 : (QuantityUsed ?? QuantityRequested) * (UnitPrice ?? 0);

    internal void Describe(Guid reservationId, string code, string name, decimal unitPrice)
    {
        ReservationId = reservationId;
        PartCode = code;
        PartName = name;
        UnitPrice = unitPrice;
    }

    internal void MarkReserved() => Status = PartUsageStatus.Reserved;

    internal void MarkPending() => Status = PartUsageStatus.Pending;

    internal void MarkConsumed(int quantity)
    {
        QuantityUsed = quantity;
        Status = PartUsageStatus.Consumed;
    }

    internal void MarkReleased()
    {
        if (Status != PartUsageStatus.Consumed)
        {
            Status = PartUsageStatus.Released;
        }
    }

    internal void RegisterUse(int quantity)
    {
        if (Status != PartUsageStatus.Reserved)
        {
            throw new DomainException("service_order.part_not_reserved", "Solo se registra el uso de un repuesto reservado.");
        }

        if (quantity < 0 || quantity > QuantityRequested)
        {
            throw new DomainException(
                "service_order.invalid_part_usage", $"La cantidad usada debe estar entre 0 y {QuantityRequested}.");
        }

        QuantityUsed = quantity;
    }
}

public sealed class Observation : Entity
{
    private Observation()
    {
    }

    internal Observation(Guid serviceOrderId, string text, string authorName, DateTime now)
    {
        ServiceOrderId = serviceOrderId;
        Text = Guard.Required(text, "service_order.observation_required", "La observación no puede estar vacía.");
        AuthorName = authorName;
        CreatedAt = now;
    }

    public Guid ServiceOrderId { get; private set; }
    public string Text { get; private set; } = string.Empty;
    public string AuthorName { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }
}

public sealed class StatusChange : Entity
{
    private StatusChange()
    {
    }

    internal StatusChange(Guid serviceOrderId, ServiceOrderStatus? from, ServiceOrderStatus to, string changedBy, string? note, DateTime now)
    {
        ServiceOrderId = serviceOrderId;
        FromStatus = from;
        ToStatus = to;
        ChangedBy = changedBy;
        Note = note;
        ChangedAt = now;
    }

    public Guid ServiceOrderId { get; private set; }
    public ServiceOrderStatus? FromStatus { get; private set; }
    public ServiceOrderStatus ToStatus { get; private set; }
    public string ChangedBy { get; private set; } = string.Empty;
    public string? Note { get; private set; }
    public DateTime ChangedAt { get; private set; }
}

public sealed record UsedPartQuantity(Guid PartUsageId, int QuantityUsed);

public sealed record ServiceOrderCreatedDomainEvent(
    Guid ServiceOrderId, string Number, Guid MotorcycleId, string MotorcycleIdentifier, string MotorcycleDescription, Guid OwnerId, string OwnerName)
    : DomainEvent;

public sealed record TechnicianAssignedDomainEvent(Guid ServiceOrderId, string Number, Guid TechnicianId, string TechnicianName) : DomainEvent;

public sealed record ServiceOrderStatusChangedDomainEvent(
    Guid ServiceOrderId, string Number, Guid OwnerId, string MotorcycleDescription, ServiceOrderStatus From, ServiceOrderStatus To) : DomainEvent;

public sealed record PartRequestedDomainEvent(Guid ServiceOrderId, Guid PartUsageId, Guid PartId, int Quantity) : DomainEvent;

public sealed record ServiceCompletedDomainEvent(
    Guid ServiceOrderId, string Number, Guid OwnerId, string MotorcycleDescription, IReadOnlyList<UsedPartQuantity> Parts) : DomainEvent;

public sealed record ServiceOrderDeliveredDomainEvent(Guid ServiceOrderId, string Number, Guid OwnerId, string MotorcycleDescription) : DomainEvent;

public sealed record ServiceOrderCancelledDomainEvent(Guid ServiceOrderId, string Number, Guid OwnerId, string MotorcycleDescription, string Reason)
    : DomainEvent;

public sealed partial class ServiceOrder : AggregateRoot
{
    private readonly List<WorkItem> _workItems = [];
    private readonly List<PartUsage> _partUsages = [];
    private readonly List<Observation> _observations = [];
    private readonly List<StatusChange> _history = [];

    private ServiceOrder()
    {
    }

    public string Number { get; private set; } = string.Empty;
    public Guid MotorcycleId { get; private set; }
    public string MotorcycleIdentifier { get; private set; } = string.Empty;
    public string MotorcycleDescription { get; private set; } = string.Empty;
    public Guid OwnerId { get; private set; }
    public string OwnerName { get; private set; } = string.Empty;
    public string Reason { get; private set; } = string.Empty;
    public int MileageKm { get; private set; }
    public ServiceOrderStatus Status { get; private set; }
    public Guid? TechnicianId { get; private set; }
    public string? TechnicianName { get; private set; }
    public string? Diagnosis { get; private set; }
    public DateTime? DiagnosedAt { get; private set; }
    public string? QualityNotes { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public DateTime? DeliveredAt { get; private set; }
    public DateTime? CancelledAt { get; private set; }
    public string? CancelReason { get; private set; }
    public IReadOnlyCollection<WorkItem> WorkItems => _workItems;
    public IReadOnlyCollection<PartUsage> PartUsages => _partUsages;
    public IReadOnlyCollection<Observation> Observations => _observations;
    public IReadOnlyCollection<StatusChange> History => _history;

    public decimal LaborTotal => _workItems.Sum(w => w.LaborCost);
    public decimal PartsTotal => _partUsages.Sum(p => p.Cost);
    public decimal Total => LaborTotal + PartsTotal;

    private ServiceOrderState State => ServiceOrderState.For(Status);

    public static ServiceOrder Create(string number, MotorcycleRef motorcycle, string reason, int mileageKm, string actor, DateTime now)
    {
        if (motorcycle.OwnerId == Guid.Empty)
        {
            throw new DomainException("service_order.motorcycle_without_owner", "La moto no tiene un propietario registrado.");
        }

        if (mileageKm < 0)
        {
            throw new DomainException("service_order.invalid_mileage", "El kilometraje no puede ser negativo.");
        }

        var order = new ServiceOrder
        {
            Number = number,
            MotorcycleId = motorcycle.Id,
            MotorcycleIdentifier = motorcycle.Identifier,
            MotorcycleDescription = motorcycle.Description,
            OwnerId = motorcycle.OwnerId,
            OwnerName = motorcycle.OwnerName,
            Reason = Guard.Required(reason, "service_order.reason_required", "Indica el motivo de ingreso."),
            MileageKm = mileageKm,
            Status = ServiceOrderStatus.Received,
            CreatedAt = now,
        };
        order._history.Add(new StatusChange(order.Id, null, ServiceOrderStatus.Received, actor, null, now));
        order.Raise(new ServiceOrderCreatedDomainEvent(
            order.Id, number, motorcycle.Id, order.MotorcycleIdentifier, order.MotorcycleDescription, order.OwnerId, order.OwnerName));
        return order;
    }

    public void AssignTechnician(Technician technician, string actor, DateTime now) => State.AssignTechnician(this, technician, actor, now);

    public void RegisterDiagnosis(string description, string actor, DateTime now) => State.RegisterDiagnosis(this, description, actor, now);

    public void StartWork(string actor, DateTime now) => State.StartWork(this, actor, now);

    public WorkItem AddWorkItem(string description, decimal laborCost, string actor, DateTime now) =>
        State.AddWorkItem(this, description, laborCost, actor, now);

    public void AddObservation(string text, string actor, DateTime now) => State.AddObservation(this, text, actor, now);

    public PartUsage RequestPart(Guid partId, int quantity, string actor, DateTime now) => State.RequestPart(this, partId, quantity, actor, now);

    public void RegisterPartUsage(Guid partUsageId, int quantityUsed, string actor, DateTime now) =>
        State.RegisterPartUsage(this, FindUsage(partUsageId), quantityUsed, now);

    public void SendToQualityControl(string actor, DateTime now) => State.SendToQualityControl(this, actor, now);

    public void ApproveQualityControl(string? notes, string actor, DateTime now) => State.ApproveQualityControl(this, notes, actor, now);

    public void RejectQualityControl(string notes, string actor, DateTime now) => State.RejectQualityControl(this, notes, actor, now);

    public void Deliver(string actor, DateTime now) => State.Deliver(this, actor, now);

    public void Cancel(string reason, string actor, DateTime now) => State.Cancel(this, reason, actor, now);

    public void ConfirmPartReserved(Guid partUsageId, Guid reservationId, string code, string name, decimal unitPrice, DateTime now)
    {
        var usage = FindUsage(partUsageId);
        usage.Describe(reservationId, code, name, unitPrice);
        if (usage.Status is PartUsageStatus.Requested or PartUsageStatus.Pending)
        {
            usage.MarkReserved();
        }

        if (Status == ServiceOrderStatus.WaitingForParts && _partUsages.All(p => p.Status != PartUsageStatus.Pending))
        {
            MoveTo(ServiceOrderStatus.InProgress, "Sistema", "Repuestos disponibles", now);
        }
    }

    public void MarkPartPending(Guid partUsageId, Guid reservationId, string code, string name, decimal unitPrice, DateTime now)
    {
        var usage = FindUsage(partUsageId);
        usage.Describe(reservationId, code, name, unitPrice);
        if (usage.Status == PartUsageStatus.Requested)
        {
            usage.MarkPending();
        }

        if (Status == ServiceOrderStatus.InProgress && usage.Status == PartUsageStatus.Pending)
        {
            MoveTo(ServiceOrderStatus.WaitingForParts, "Sistema", $"Sin stock de {name}", now);
        }
    }

    public void MarkPartConsumed(Guid partUsageId, int quantity) => FindUsage(partUsageId).MarkConsumed(quantity);

    public void MarkPartReleased(Guid partUsageId) => FindUsage(partUsageId).MarkReleased();

    internal void ApplyTechnician(Technician technician)
    {
        if (!technician.IsActive)
        {
            throw new DomainException("service_order.technician_inactive", "El técnico está desactivado.");
        }

        TechnicianId = technician.Id;
        TechnicianName = technician.FullName;
        Raise(new TechnicianAssignedDomainEvent(Id, Number, technician.Id, technician.FullName));
    }

    internal void ApplyDiagnosis(string description, DateTime now)
    {
        Diagnosis = Guard.Required(description, "service_order.diagnosis_required", "El diagnóstico no puede estar vacío.");
        DiagnosedAt = now;
    }

    internal WorkItem ApplyWorkItem(string description, decimal laborCost, string actor, DateTime now)
    {
        var item = new WorkItem(Id, description, laborCost, actor, now);
        _workItems.Add(item);
        return item;
    }

    internal void ApplyObservation(string text, string actor, DateTime now) => _observations.Add(new Observation(Id, text, actor, now));

    internal PartUsage ApplyPartRequest(Guid partId, int quantity, string actor, DateTime now)
    {
        var usage = new PartUsage(Id, partId, quantity, actor, now);
        _partUsages.Add(usage);
        Raise(new PartRequestedDomainEvent(Id, usage.Id, partId, quantity));
        return usage;
    }

    internal void EnsureReadyForQualityControl()
    {
        if (_workItems.Count == 0)
        {
            throw new DomainException("service_order.no_work_items", "Registra al menos un trabajo antes de enviar a control.");
        }

        if (_partUsages.Any(p => p.Status is PartUsageStatus.Requested or PartUsageStatus.Pending))
        {
            throw new DomainException("service_order.parts_pending", "Hay repuestos pendientes; espera a que estén reservados.");
        }

        if (_partUsages.Any(p => p.Status == PartUsageStatus.Reserved && p.QuantityUsed is null))
        {
            throw new DomainException("service_order.part_usage_missing", "Registra cuánto usaste de cada repuesto reservado.");
        }
    }

    internal void ApplyQualityNotes(string? notes) => QualityNotes = Guard.Optional(notes);

    internal void ApplyCompleted(DateTime now)
    {
        CompletedAt = now;
        var usedParts = _partUsages
            .Where(p => p.Status == PartUsageStatus.Reserved)
            .Select(p => new UsedPartQuantity(p.Id, p.QuantityUsed ?? 0))
            .ToList();
        Raise(new ServiceCompletedDomainEvent(Id, Number, OwnerId, MotorcycleDescription, usedParts));
    }

    internal void ApplyDelivered(DateTime now)
    {
        DeliveredAt = now;
        Raise(new ServiceOrderDeliveredDomainEvent(Id, Number, OwnerId, MotorcycleDescription));
    }

    internal void ApplyCancelled(string reason, DateTime now)
    {
        CancelReason = Guard.Required(reason, "service_order.cancel_reason_required", "Indica el motivo de la cancelación.");
        CancelledAt = now;
        Raise(new ServiceOrderCancelledDomainEvent(Id, Number, OwnerId, MotorcycleDescription, CancelReason));
    }

    internal void MoveTo(ServiceOrderStatus status, string actor, string? note, DateTime now)
    {
        var from = Status;
        Status = status;
        _history.Add(new StatusChange(Id, from, status, actor, note, now));
        Raise(new ServiceOrderStatusChangedDomainEvent(Id, Number, OwnerId, MotorcycleDescription, from, status));
    }

    private PartUsage FindUsage(Guid partUsageId) =>
        _partUsages.FirstOrDefault(p => p.Id == partUsageId)
        ?? throw new DomainException("service_order.part_usage_not_found", "El repuesto no pertenece a esta orden.");
}
