using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public enum QuotationStatus
{
    Created,
    Sent,
    Accepted,
    Rejected,
    Expired,
}

public enum DiscountType
{
    None,
    Percentage,
    Amount,
}

public sealed record UnitSnapshot(Guid UnitId, string Identifier, string Description, string Color, decimal Price);

public abstract record Discount
{
    public abstract DiscountType Type { get; }
    public abstract decimal Value { get; }

    public abstract decimal AmountFor(decimal subtotal);

    public static Discount From(DiscountType type, decimal value) => type switch
    {
        DiscountType.None => new NoDiscount(),
        DiscountType.Percentage => new PercentageDiscount(value),
        DiscountType.Amount => new AmountDiscount(value),
        _ => throw new DomainException("quotation.invalid_discount", "El tipo de descuento no es válido."),
    };
}

public sealed record NoDiscount : Discount
{
    public override DiscountType Type => DiscountType.None;
    public override decimal Value => 0;

    public override decimal AmountFor(decimal subtotal) => 0;
}

public sealed record PercentageDiscount : Discount
{
    public PercentageDiscount(decimal percent)
    {
        if (percent is <= 0 or > 100)
        {
            throw new DomainException("quotation.invalid_discount", "El porcentaje de descuento debe estar entre 0 y 100.");
        }
        Value = percent;
    }

    public override DiscountType Type => DiscountType.Percentage;
    public override decimal Value { get; }

    public override decimal AmountFor(decimal subtotal) => decimal.Round(subtotal * Value / 100m, 2);
}

public sealed record AmountDiscount : Discount
{
    public AmountDiscount(decimal amount)
    {
        if (amount <= 0)
        {
            throw new DomainException("quotation.invalid_discount", "El descuento debe ser mayor a cero.");
        }
        Value = decimal.Round(amount, 2);
    }

    public override DiscountType Type => DiscountType.Amount;
    public override decimal Value { get; }

    public override decimal AmountFor(decimal subtotal)
    {
        if (Value > subtotal)
        {
            throw new DomainException("quotation.invalid_discount", "El descuento no puede superar el subtotal.");
        }
        return Value;
    }
}

public sealed record QuotationItemDraft(string Description, int Quantity, decimal UnitPrice);

public sealed class QuotationItem : Entity
{
    private QuotationItem()
    {
    }

    internal QuotationItem(Guid quotationId, QuotationItemDraft draft)
    {
        QuotationId = quotationId;
        Description = Guard.Required(draft.Description, "quotation.item_description_required", "Cada ítem necesita una descripción.");
        Quantity = Guard.Positive(draft.Quantity, "quotation.invalid_item_quantity", "La cantidad de cada ítem debe ser mayor a cero.");
        UnitPrice = Guard.NotNegative(draft.UnitPrice, "quotation.invalid_item_price", "El precio de cada ítem no puede ser negativo.");
    }

    public Guid QuotationId { get; private set; }
    public string Description { get; private set; } = string.Empty;
    public int Quantity { get; private set; }
    public decimal UnitPrice { get; private set; }
    public decimal Total => Quantity * UnitPrice;
}

public sealed record QuotationCreatedDomainEvent(Guid QuotationId, string Number, Guid? OpportunityId) : DomainEvent;

public sealed record QuotationSentDomainEvent(
    Guid QuotationId, string Number, Guid CustomerId, string MotorcycleDescription, decimal Total, DateTime ValidUntil, SellerRef Seller) : DomainEvent;

public sealed record QuotationAcceptedDomainEvent(Guid QuotationId) : DomainEvent;

public sealed record QuotationRejectedDomainEvent(Guid QuotationId) : DomainEvent;

public sealed record QuotationExpiredDomainEvent(Guid QuotationId) : DomainEvent;

public sealed class Quotation : AggregateRoot
{
    private readonly List<QuotationItem> _items = [];

    private Quotation()
    {
    }

    public string Number { get; private set; } = string.Empty;
    public Guid CustomerId { get; private set; }
    public string CustomerName { get; private set; } = string.Empty;
    public SellerRef Seller { get; private set; } = null!;
    public Guid? OpportunityId { get; private set; }
    public UnitSnapshot Unit { get; private set; } = null!;
    public IReadOnlyCollection<QuotationItem> Items => _items;
    public DiscountType DiscountType { get; private set; }
    public decimal DiscountValue { get; private set; }
    public decimal Subtotal { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal Total { get; private set; }
    public QuotationStatus Status { get; private set; }
    public DateTime ValidUntil { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? SentAt { get; private set; }
    public DateTime? AcceptedAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }
    public Guid? ReservationId { get; private set; }

    public static Quotation Create(
        string number,
        Customer customer,
        SellerRef seller,
        Opportunity? opportunity,
        UnitSnapshot unit,
        bool unitIsAvailable,
        IReadOnlyCollection<QuotationItemDraft> items,
        Discount discount,
        DateTime now,
        int validityDays)
    {
        if (!unitIsAvailable)
        {
            throw new DomainException("quotation.unit_not_available", "La unidad elegida no está disponible.");
        }

        if (opportunity is not null && (!opportunity.IsOpen || opportunity.CustomerId != customer.Id))
        {
            throw new DomainException(
                "quotation.opportunity_invalid", "La oportunidad debe estar abierta y pertenecer al mismo cliente de la cotización.");
        }

        var quotation = new Quotation
        {
            Number = number,
            CustomerId = customer.Id,
            CustomerName = customer.FullName,
            Seller = opportunity?.Seller ?? seller,
            OpportunityId = opportunity?.Id,
            Unit = unit,
            DiscountType = discount.Type,
            DiscountValue = discount.Value,
            Status = QuotationStatus.Created,
            ValidUntil = now.AddDays(validityDays),
            CreatedAt = now,
        };
        quotation._items.AddRange(items.Select(item => new QuotationItem(quotation.Id, item)));
        quotation.Subtotal = unit.Price + quotation._items.Sum(item => item.Total);
        quotation.DiscountAmount = discount.AmountFor(quotation.Subtotal);
        quotation.Total = quotation.Subtotal - quotation.DiscountAmount;
        quotation.Raise(new QuotationCreatedDomainEvent(quotation.Id, number, quotation.OpportunityId));
        return quotation;
    }

    public void Send(DateTime now)
    {
        EnsureOpen(now);
        if (Status == QuotationStatus.Sent)
        {
            return;
        }

        Status = QuotationStatus.Sent;
        SentAt = now;
        Raise(new QuotationSentDomainEvent(Id, Number, CustomerId, Unit.Description, Total, ValidUntil, Seller));
    }

    public void Accept(DateTime now)
    {
        EnsureOpen(now);
        Status = QuotationStatus.Accepted;
        AcceptedAt = now;
        ClosedAt = now;
        Raise(new QuotationAcceptedDomainEvent(Id));
    }

    public void Reject(DateTime now)
    {
        EnsureOpen(now);
        Status = QuotationStatus.Rejected;
        ClosedAt = now;
        Raise(new QuotationRejectedDomainEvent(Id));
    }

    public bool ExpireIfDue(DateTime now)
    {
        if (!IsOpen || now <= ValidUntil)
        {
            return false;
        }

        Status = QuotationStatus.Expired;
        ClosedAt = now;
        Raise(new QuotationExpiredDomainEvent(Id));
        return true;
    }

    public void AttachReservation(Guid reservationId) => ReservationId = reservationId;

    public void ReopenAfterReservationRejected(Guid reservationId, DateTime now)
    {
        if (Status != QuotationStatus.Accepted || ReservationId != reservationId)
        {
            return;
        }

        ReservationId = null;
        AcceptedAt = null;
        ClosedAt = null;
        if (now > ValidUntil)
        {
            Status = QuotationStatus.Expired;
            ClosedAt = now;
            Raise(new QuotationExpiredDomainEvent(Id));
            return;
        }

        Status = SentAt is not null ? QuotationStatus.Sent : QuotationStatus.Created;
    }

    private bool IsOpen => Status is QuotationStatus.Created or QuotationStatus.Sent;

    private void EnsureOpen(DateTime now)
    {
        if (!IsOpen)
        {
            throw new DomainException("quotation.closed", "La cotización ya fue aceptada, rechazada o venció; no se puede modificar.");
        }

        if (now > ValidUntil)
        {
            throw new DomainException("quotation.expired", "La cotización venció. Crea una nueva.");
        }
    }
}
