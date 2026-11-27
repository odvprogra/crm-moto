using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public enum ReservationStatus
{
    Pending,
    Active,
    Rejected,
    Converted,
    Expired,
    Cancelled,
}

public sealed record ReservationRequestedDomainEvent(Guid ReservationId, Guid UnitId, Guid CustomerId) : DomainEvent;

public sealed record ReservationActivatedDomainEvent(
    Guid ReservationId, Guid CustomerId, Guid UnitId, string MotorcycleDescription, DateTime ExpiresAt, SellerRef Seller) : DomainEvent;

public sealed record ReservationRejectedDomainEvent(
    Guid ReservationId, Guid CustomerId, Guid UnitId, string MotorcycleDescription, SellerRef Seller, string Reason) : DomainEvent;

public sealed record ReservationExpiredDomainEvent(
    Guid ReservationId, Guid CustomerId, Guid UnitId, string MotorcycleDescription, SellerRef Seller) : DomainEvent;

public sealed record ReservationCancelledDomainEvent(Guid ReservationId, Guid UnitId, string Reason) : DomainEvent;

public sealed class Reservation : AggregateRoot
{
    private Reservation()
    {
    }

    public Guid QuotationId { get; private set; }
    public Guid CustomerId { get; private set; }
    public string CustomerName { get; private set; } = string.Empty;
    public SellerRef Seller { get; private set; } = null!;
    public Guid? OpportunityId { get; private set; }
    public UnitSnapshot Unit { get; private set; } = null!;
    public ReservationStatus Status { get; private set; }
    public DateTime RequestedAt { get; private set; }
    public DateTime? ActivatedAt { get; private set; }
    public DateTime? ExpiresAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }
    public string? Reason { get; private set; }
    public DateTime? UnitReleasedAt { get; private set; }

    public static Reservation Request(Quotation quotation, DateTime now)
    {
        if (quotation.Status != QuotationStatus.Accepted)
        {
            throw new DomainException("reservation.quotation_not_accepted", "Solo se reserva una unidad de una cotización aceptada.");
        }

        var reservation = new Reservation
        {
            QuotationId = quotation.Id,
            CustomerId = quotation.CustomerId,
            CustomerName = quotation.CustomerName,
            Seller = quotation.Seller,
            OpportunityId = quotation.OpportunityId,
            Unit = quotation.Unit with { },
            Status = ReservationStatus.Pending,
            RequestedAt = now,
        };
        reservation.Raise(new ReservationRequestedDomainEvent(reservation.Id, reservation.Unit.UnitId, reservation.CustomerId));
        return reservation;
    }

    public void Activate(DateTime now, TimeSpan duration)
    {
        if (Status == ReservationStatus.Active)
        {
            return;
        }

        EnsureStatus(ReservationStatus.Pending, "activar");
        Status = ReservationStatus.Active;
        ActivatedAt = now;
        ExpiresAt = now.Add(duration);
        Raise(new ReservationActivatedDomainEvent(Id, CustomerId, Unit.UnitId, Unit.Description, ExpiresAt.Value, Seller));
    }

    public void Reject(string reason, DateTime now)
    {
        if (Status == ReservationStatus.Rejected)
        {
            return;
        }

        EnsureStatus(ReservationStatus.Pending, "rechazar");
        Status = ReservationStatus.Rejected;
        Reason = reason;
        ClosedAt = now;
        Raise(new ReservationRejectedDomainEvent(Id, CustomerId, Unit.UnitId, Unit.Description, Seller, reason));
    }

    public bool ExpireIfDue(DateTime now)
    {
        if (Status != ReservationStatus.Active || now < ExpiresAt)
        {
            return false;
        }

        Status = ReservationStatus.Expired;
        ClosedAt = now;
        Reason = "Venció el plazo de la reserva sin confirmar la venta.";
        Raise(new ReservationExpiredDomainEvent(Id, CustomerId, Unit.UnitId, Unit.Description, Seller));
        return true;
    }

    public void Cancel(string? reason, DateTime now)
    {
        EnsureStatus(ReservationStatus.Active, "cancelar");
        Status = ReservationStatus.Cancelled;
        Reason = Guard.Optional(reason) ?? "Cancelada por el asesor.";
        ClosedAt = now;
        Raise(new ReservationCancelledDomainEvent(Id, Unit.UnitId, Reason));
    }

    public void Convert(Guid customerId, DateTime now)
    {
        if (Status != ReservationStatus.Active || CustomerId != customerId)
        {
            throw new DomainException("sale.reservation_not_active", "La venta necesita una reserva activa del mismo cliente.");
        }

        if (now >= ExpiresAt)
        {
            throw new DomainException("reservation.expired", "La reserva venció. Vuelve a cotizar la unidad.");
        }

        Status = ReservationStatus.Converted;
        ClosedAt = now;
    }

    public void RecordUnitReleased(DateTime now) => UnitReleasedAt ??= now;

    private void EnsureStatus(ReservationStatus expected, string action)
    {
        if (Status != expected)
        {
            throw new DomainException("reservation.invalid_transition", $"No se puede {action} una reserva en estado {Status}.");
        }
    }
}
