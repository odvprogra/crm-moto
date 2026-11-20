using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Workshop.Domain;

internal abstract class ServiceOrderState
{
    public static ServiceOrderState For(ServiceOrderStatus status) => status switch
    {
        ServiceOrderStatus.Received => ReceivedState.Instance,
        ServiceOrderStatus.Diagnosis => DiagnosisState.Instance,
        ServiceOrderStatus.InProgress => InProgressState.Instance,
        ServiceOrderStatus.WaitingForParts => WaitingForPartsState.Instance,
        ServiceOrderStatus.QualityControl => QualityControlState.Instance,
        ServiceOrderStatus.Ready => ReadyState.Instance,
        ServiceOrderStatus.Delivered => DeliveredState.Instance,
        ServiceOrderStatus.Cancelled => CancelledState.Instance,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
    };

    protected abstract string Label { get; }

    public virtual void AssignTechnician(ServiceOrder order, Technician technician, string actor, DateTime now) =>
        throw Invalid("asignar un técnico");

    public virtual void RegisterDiagnosis(ServiceOrder order, string description, string actor, DateTime now) =>
        throw Invalid("registrar el diagnóstico");

    public virtual void StartWork(ServiceOrder order, string actor, DateTime now) => throw Invalid("iniciar el trabajo");

    public virtual WorkItem AddWorkItem(ServiceOrder order, string description, decimal laborCost, string actor, DateTime now) =>
        throw Invalid("agregar trabajos");

    public virtual void AddObservation(ServiceOrder order, string text, string actor, DateTime now) =>
        order.ApplyObservation(text, actor, now);

    public virtual PartUsage RequestPart(ServiceOrder order, Guid partId, int quantity, string actor, DateTime now) =>
        throw Invalid("pedir repuestos");

    public virtual void RegisterPartUsage(ServiceOrder order, PartUsage usage, int quantityUsed, DateTime now) =>
        throw Invalid("registrar el uso de repuestos");

    public virtual void SendToQualityControl(ServiceOrder order, string actor, DateTime now) => throw Invalid("enviar a control");

    public virtual void ApproveQualityControl(ServiceOrder order, string? notes, string actor, DateTime now) =>
        throw Invalid("aprobar el control");

    public virtual void RejectQualityControl(ServiceOrder order, string notes, string actor, DateTime now) =>
        throw Invalid("rechazar el control");

    public virtual void Deliver(ServiceOrder order, string actor, DateTime now) => throw Invalid("entregar");

    public virtual void Cancel(ServiceOrder order, string reason, string actor, DateTime now) => throw Invalid("cancelar");

    protected static void Reassign(ServiceOrder order, Technician technician) => order.ApplyTechnician(technician);

    protected static void CancelOrder(ServiceOrder order, string reason, string actor, DateTime now)
    {
        order.ApplyCancelled(reason, now);
        order.MoveTo(ServiceOrderStatus.Cancelled, actor, reason, now);
    }

    private DomainException Invalid(string action) =>
        new("service_order.invalid_transition", $"No se puede {action} con la orden en estado {Label}.");
}

internal sealed class ReceivedState : ServiceOrderState
{
    public static readonly ReceivedState Instance = new();

    protected override string Label => "RECIBIDA";

    public override void AssignTechnician(ServiceOrder order, Technician technician, string actor, DateTime now)
    {
        order.ApplyTechnician(technician);
        order.MoveTo(ServiceOrderStatus.Diagnosis, actor, $"Técnico asignado: {technician.FullName}", now);
    }

    public override void Cancel(ServiceOrder order, string reason, string actor, DateTime now) => CancelOrder(order, reason, actor, now);
}

internal sealed class DiagnosisState : ServiceOrderState
{
    public static readonly DiagnosisState Instance = new();

    protected override string Label => "DIAGNÓSTICO";

    public override void AssignTechnician(ServiceOrder order, Technician technician, string actor, DateTime now) => Reassign(order, technician);

    public override void RegisterDiagnosis(ServiceOrder order, string description, string actor, DateTime now) =>
        order.ApplyDiagnosis(description, now);

    public override void StartWork(ServiceOrder order, string actor, DateTime now)
    {
        if (order.Diagnosis is null)
        {
            throw new DomainException("service_order.diagnosis_missing", "Registra el diagnóstico antes de iniciar el trabajo.");
        }

        if (order.TechnicianId is null)
        {
            throw new DomainException("service_order.technician_missing", "Asigna un técnico antes de iniciar el trabajo.");
        }

        order.MoveTo(ServiceOrderStatus.InProgress, actor, null, now);
    }

    public override void Cancel(ServiceOrder order, string reason, string actor, DateTime now) => CancelOrder(order, reason, actor, now);
}

internal sealed class InProgressState : ServiceOrderState
{
    public static readonly InProgressState Instance = new();

    protected override string Label => "EN PROCESO";

    public override void AssignTechnician(ServiceOrder order, Technician technician, string actor, DateTime now) => Reassign(order, technician);

    public override WorkItem AddWorkItem(ServiceOrder order, string description, decimal laborCost, string actor, DateTime now) =>
        order.ApplyWorkItem(description, laborCost, actor, now);

    public override PartUsage RequestPart(ServiceOrder order, Guid partId, int quantity, string actor, DateTime now) =>
        order.ApplyPartRequest(partId, quantity, actor, now);

    public override void RegisterPartUsage(ServiceOrder order, PartUsage usage, int quantityUsed, DateTime now) =>
        usage.RegisterUse(quantityUsed);

    public override void SendToQualityControl(ServiceOrder order, string actor, DateTime now)
    {
        order.EnsureReadyForQualityControl();
        order.MoveTo(ServiceOrderStatus.QualityControl, actor, null, now);
    }

    public override void Cancel(ServiceOrder order, string reason, string actor, DateTime now) => CancelOrder(order, reason, actor, now);
}

internal sealed class WaitingForPartsState : ServiceOrderState
{
    public static readonly WaitingForPartsState Instance = new();

    protected override string Label => "EN ESPERA DE REPUESTO";

    public override void AssignTechnician(ServiceOrder order, Technician technician, string actor, DateTime now) => Reassign(order, technician);

    public override WorkItem AddWorkItem(ServiceOrder order, string description, decimal laborCost, string actor, DateTime now) =>
        order.ApplyWorkItem(description, laborCost, actor, now);

    public override void RegisterPartUsage(ServiceOrder order, PartUsage usage, int quantityUsed, DateTime now) =>
        usage.RegisterUse(quantityUsed);

    public override void Cancel(ServiceOrder order, string reason, string actor, DateTime now) => CancelOrder(order, reason, actor, now);
}

internal sealed class QualityControlState : ServiceOrderState
{
    public static readonly QualityControlState Instance = new();

    protected override string Label => "CONTROL";

    public override void ApproveQualityControl(ServiceOrder order, string? notes, string actor, DateTime now)
    {
        order.ApplyQualityNotes(notes);
        order.ApplyCompleted(now);
        order.MoveTo(ServiceOrderStatus.Ready, actor, notes, now);
    }

    public override void RejectQualityControl(ServiceOrder order, string notes, string actor, DateTime now)
    {
        var reason = Guard.Required(notes, "service_order.rejection_notes_required", "Explica qué hay que corregir.");
        order.ApplyQualityNotes(reason);
        order.MoveTo(ServiceOrderStatus.InProgress, actor, $"Control rechazado: {reason}", now);
    }
}

internal sealed class ReadyState : ServiceOrderState
{
    public static readonly ReadyState Instance = new();

    protected override string Label => "LISTA";

    public override void Deliver(ServiceOrder order, string actor, DateTime now)
    {
        order.ApplyDelivered(now);
        order.MoveTo(ServiceOrderStatus.Delivered, actor, null, now);
    }
}

internal sealed class DeliveredState : ServiceOrderState
{
    public static readonly DeliveredState Instance = new();

    protected override string Label => "ENTREGADA";

    public override void AddObservation(ServiceOrder order, string text, string actor, DateTime now) =>
        throw new DomainException("service_order.closed", "La orden ya fue entregada.");
}

internal sealed class CancelledState : ServiceOrderState
{
    public static readonly CancelledState Instance = new();

    protected override string Label => "CANCELADA";

    public override void AddObservation(ServiceOrder order, string text, string actor, DateTime now) =>
        throw new DomainException("service_order.closed", "La orden está cancelada.");
}
