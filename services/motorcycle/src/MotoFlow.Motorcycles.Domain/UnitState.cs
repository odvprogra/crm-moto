using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Motorcycles.Domain;

internal abstract class UnitState
{
    public static UnitState For(UnitStatus status) => status switch
    {
        UnitStatus.Available => AvailableState.Instance,
        UnitStatus.Reserved => ReservedState.Instance,
        UnitStatus.Sold => SoldState.Instance,
        UnitStatus.Delivered => DeliveredState.Instance,
        UnitStatus.External => ExternalState.Instance,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
    };

    public virtual void RequestReservation(MotorcycleUnit unit, Guid reservationId, Guid customerId, DateTime now) =>
        unit.RejectReservation(reservationId, "La unidad no está disponible.");

    public virtual void Release(MotorcycleUnit unit, Guid? reservationId, Guid? saleId, DateTime now) =>
        throw Invalid("liberar");

    public virtual void MarkAsSold(MotorcycleUnit unit, Guid reservationId, Guid saleId, DateTime now) =>
        throw Invalid("marcar como vendida");

    public virtual void Deliver(MotorcycleUnit unit, Guid saleId, Guid ownerId, string ownerName, DateTime now) =>
        throw Invalid("entregar");

    protected abstract string Label { get; }

    private DomainException Invalid(string action) =>
        new("motorcycle.invalid_transition", $"No se puede {action} una unidad {Label}.");
}

internal sealed class AvailableState : UnitState
{
    public static readonly AvailableState Instance = new();

    protected override string Label => "disponible";

    public override void RequestReservation(MotorcycleUnit unit, Guid reservationId, Guid customerId, DateTime now) =>
        unit.ApplyReserved(reservationId, customerId, now);

    public override void Release(MotorcycleUnit unit, Guid? reservationId, Guid? saleId, DateTime now)
    {
    }
}

internal sealed class ReservedState : UnitState
{
    public static readonly ReservedState Instance = new();

    protected override string Label => "reservada";

    public override void RequestReservation(MotorcycleUnit unit, Guid reservationId, Guid customerId, DateTime now)
    {
        if (unit.ReservationId != reservationId)
        {
            base.RequestReservation(unit, reservationId, customerId, now);
        }
    }

    public override void Release(MotorcycleUnit unit, Guid? reservationId, Guid? saleId, DateTime now)
    {
        if (reservationId == unit.ReservationId)
        {
            unit.ApplyReleased(now);
        }
    }

    public override void MarkAsSold(MotorcycleUnit unit, Guid reservationId, Guid saleId, DateTime now)
    {
        if (unit.ReservationId != reservationId)
        {
            throw new DomainException("motorcycle.not_reserved_for_sale", "La unidad está reservada para otra operación.");
        }
        unit.ApplySold(saleId, now);
    }
}

internal sealed class SoldState : UnitState
{
    public static readonly SoldState Instance = new();

    protected override string Label => "vendida";

    public override void Release(MotorcycleUnit unit, Guid? reservationId, Guid? saleId, DateTime now)
    {
        if (saleId is not null && saleId == unit.SaleId)
        {
            unit.ApplyReleased(now);
        }
    }

    public override void MarkAsSold(MotorcycleUnit unit, Guid reservationId, Guid saleId, DateTime now)
    {
        if (unit.SaleId != saleId)
        {
            base.MarkAsSold(unit, reservationId, saleId, now);
        }
    }

    public override void Deliver(MotorcycleUnit unit, Guid saleId, Guid ownerId, string ownerName, DateTime now)
    {
        if (unit.SaleId != saleId)
        {
            throw new DomainException("motorcycle.not_sold_in_sale", "La unidad fue vendida en otra venta.");
        }
        unit.ApplyDelivered(ownerId, ownerName, now);
    }
}

internal sealed class DeliveredState : UnitState
{
    public static readonly DeliveredState Instance = new();

    protected override string Label => "entregada";

    public override void Deliver(MotorcycleUnit unit, Guid saleId, Guid ownerId, string ownerName, DateTime now)
    {
        if (unit.SaleId != saleId)
        {
            base.Deliver(unit, saleId, ownerId, ownerName, now);
        }
    }
}

internal sealed class ExternalState : UnitState
{
    public static readonly ExternalState Instance = new();

    protected override string Label => "externa";

    public override void RequestReservation(MotorcycleUnit unit, Guid reservationId, Guid customerId, DateTime now) =>
        unit.RejectReservation(reservationId, "Las motos externas no se venden.");
}
