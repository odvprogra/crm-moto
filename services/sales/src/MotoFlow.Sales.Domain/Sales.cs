using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public enum SaleStatus
{
    Confirmed,
    ReadyForDelivery,
    Delivered,
    Cancelled,
}

public enum PaymentMethod
{
    Cash,
    Transfer,
    Card,
}

public sealed record SimulatedPayment(PaymentMethod Method, string Reference, bool Approved, string Message);

public sealed record PaymentSimulatedDomainEvent(Guid SaleId, PaymentMethod Method, string Reference, decimal Amount) : DomainEvent;

public sealed record SaleConfirmedDomainEvent(
    Guid SaleId,
    string Number,
    Guid ReservationId,
    Guid CustomerId,
    Guid UnitId,
    string MotorcycleDescription,
    decimal Total,
    SellerRef Seller,
    Guid? OpportunityId) : DomainEvent;

public sealed record SaleReadyForDeliveryDomainEvent(Guid SaleId) : DomainEvent;

public sealed record MotorcycleDeliveredDomainEvent(
    Guid SaleId,
    string Number,
    Guid CustomerId,
    string CustomerName,
    Guid UnitId,
    string MotorcycleDescription,
    DateTime DeliveredAt,
    SellerRef Seller) : DomainEvent;

public sealed record SaleCancelledDomainEvent(
    Guid SaleId, string Number, Guid CustomerId, Guid UnitId, string MotorcycleDescription, string Reason, SellerRef Seller, Guid? OpportunityId)
    : DomainEvent;

public sealed class Sale : AggregateRoot
{
    private Sale()
    {
    }

    public string Number { get; private set; } = string.Empty;
    public Guid ReservationId { get; private set; }
    public Guid QuotationId { get; private set; }
    public Guid CustomerId { get; private set; }
    public string CustomerName { get; private set; } = string.Empty;
    public SellerRef Seller { get; private set; } = null!;
    public Guid? OpportunityId { get; private set; }
    public UnitSnapshot Unit { get; private set; } = null!;
    public decimal Total { get; private set; }
    public PaymentMethod PaymentMethod { get; private set; }
    public string PaymentReference { get; private set; } = string.Empty;
    public SaleStatus Status { get; private set; }
    public DateTime ConfirmedAt { get; private set; }
    public DateTime? ReadyForDeliveryAt { get; private set; }
    public DateTime? DeliveredAt { get; private set; }
    public string? DeliveryNotes { get; private set; }
    public DateTime? OwnerAssignedAt { get; private set; }
    public DateTime? CancelledAt { get; private set; }
    public string? CancelReason { get; private set; }
    public DateTime? UnitReleasedAt { get; private set; }

    public static Sale Confirm(string number, Reservation reservation, Customer customer, Quotation quotation, SimulatedPayment payment, DateTime now)
    {
        if (customer.Type != CustomerType.Customer)
        {
            throw new DomainException("sale.customer_is_prospect", "Convierte al prospecto en cliente (con CI o NIT) antes de confirmar la venta.");
        }

        if (quotation.Id != reservation.QuotationId)
        {
            throw new DomainException("sale.quotation_mismatch", "La cotización no corresponde a la reserva.");
        }

        if (!payment.Approved)
        {
            throw new DomainException("sale.payment_rejected", payment.Message);
        }

        reservation.Convert(customer.Id, now);

        var sale = new Sale
        {
            Number = number,
            ReservationId = reservation.Id,
            QuotationId = quotation.Id,
            CustomerId = customer.Id,
            CustomerName = customer.FullName,
            Seller = reservation.Seller,
            OpportunityId = reservation.OpportunityId,
            Unit = reservation.Unit with { },
            Total = quotation.Total,
            PaymentMethod = payment.Method,
            PaymentReference = payment.Reference,
            Status = SaleStatus.Confirmed,
            ConfirmedAt = now,
        };
        sale.Raise(new PaymentSimulatedDomainEvent(sale.Id, payment.Method, payment.Reference, sale.Total));
        sale.Raise(new SaleConfirmedDomainEvent(
            sale.Id, number, reservation.Id, customer.Id, sale.Unit.UnitId, sale.Unit.Description, sale.Total, sale.Seller, sale.OpportunityId));
        return sale;
    }

    public void RegisterUnitSold(DateTime now)
    {
        if (Status != SaleStatus.Confirmed)
        {
            return;
        }

        Status = SaleStatus.ReadyForDelivery;
        ReadyForDeliveryAt = now;
        Raise(new SaleReadyForDeliveryDomainEvent(Id));
    }

    public void Deliver(string? notes, DateTime now)
    {
        if (Status == SaleStatus.Confirmed)
        {
            throw new DomainException("sale.unit_not_confirmed", "La unidad todavía no figura como vendida. Espera unos segundos y vuelve a intentarlo.");
        }

        if (Status != SaleStatus.ReadyForDelivery)
        {
            throw new DomainException("sale.invalid_transition", "Solo se entrega una venta lista para entrega.");
        }

        Status = SaleStatus.Delivered;
        DeliveredAt = now;
        DeliveryNotes = Guard.Optional(notes);
        Raise(new MotorcycleDeliveredDomainEvent(Id, Number, CustomerId, CustomerName, Unit.UnitId, Unit.Description, now, Seller));
    }

    public void Cancel(string reason, DateTime now)
    {
        if (Status is not (SaleStatus.Confirmed or SaleStatus.ReadyForDelivery))
        {
            throw new DomainException("sale.cannot_cancel", "Solo se cancela una venta que todavía no se entregó.");
        }

        CancelReason = Guard.Required(reason, "sale.cancel_reason_required", "Indica el motivo de la cancelación.");
        Status = SaleStatus.Cancelled;
        CancelledAt = now;
        Raise(new SaleCancelledDomainEvent(Id, Number, CustomerId, Unit.UnitId, Unit.Description, CancelReason, Seller, OpportunityId));
    }

    public void RecordOwnerAssigned(DateTime now) => OwnerAssignedAt ??= now;

    public void RecordUnitReleased(DateTime now) => UnitReleasedAt ??= now;
}
