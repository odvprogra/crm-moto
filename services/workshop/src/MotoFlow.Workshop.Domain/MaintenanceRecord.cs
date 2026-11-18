using System.Globalization;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Workshop.Domain;

public sealed record MaintenanceRecordAddedDomainEvent(Guid RecordId, Guid MotorcycleId, string OrderNumber) : DomainEvent;

public sealed class MaintenanceRecord : AggregateRoot
{
    private static readonly CultureInfo Bolivia = CultureInfo.GetCultureInfo("es-BO");

    private MaintenanceRecord()
    {
    }

    public Guid ServiceOrderId { get; private set; }
    public string OrderNumber { get; private set; } = string.Empty;
    public Guid MotorcycleId { get; private set; }
    public string MotorcycleIdentifier { get; private set; } = string.Empty;
    public string MotorcycleDescription { get; private set; } = string.Empty;
    public Guid OwnerId { get; private set; }
    public string OwnerName { get; private set; } = string.Empty;
    public int MileageKm { get; private set; }
    public string Reason { get; private set; } = string.Empty;
    public string Diagnosis { get; private set; } = string.Empty;
    public List<string> Works { get; private set; } = [];
    public List<string> Parts { get; private set; } = [];
    public string? TechnicianName { get; private set; }
    public decimal Total { get; private set; }
    public DateTime DeliveredAt { get; private set; }

    public static MaintenanceRecord FromDeliveredOrder(ServiceOrder order, DateTime now)
    {
        if (order.Status != ServiceOrderStatus.Delivered)
        {
            throw new DomainException("maintenance_record.order_not_delivered", "Solo se registra en el historial una orden entregada.");
        }

        var record = new MaintenanceRecord
        {
            ServiceOrderId = order.Id,
            OrderNumber = order.Number,
            MotorcycleId = order.MotorcycleId,
            MotorcycleIdentifier = order.MotorcycleIdentifier,
            MotorcycleDescription = order.MotorcycleDescription,
            OwnerId = order.OwnerId,
            OwnerName = order.OwnerName,
            MileageKm = order.MileageKm,
            Reason = order.Reason,
            Diagnosis = order.Diagnosis ?? string.Empty,
            Works = order.WorkItems.Select(w => $"{w.Description} ({w.LaborCost.ToString("C", Bolivia)})").ToList(),
            Parts = order.PartUsages
                .Where(p => p.Status is PartUsageStatus.Consumed or PartUsageStatus.Reserved && (p.QuantityUsed ?? 0) > 0)
                .Select(p => $"{p.PartName ?? p.PartCode ?? "Repuesto"} x{p.QuantityUsed}")
                .ToList(),
            TechnicianName = order.TechnicianName,
            Total = order.Total,
            DeliveredAt = order.DeliveredAt ?? now,
        };
        record.Raise(new MaintenanceRecordAddedDomainEvent(record.Id, record.MotorcycleId, record.OrderNumber));
        return record;
    }
}
