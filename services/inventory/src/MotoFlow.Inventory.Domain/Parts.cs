using System.Text.RegularExpressions;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Inventory.Domain;

public sealed partial record PartCode
{
    private PartCode(string value) => Value = value;

    public string Value { get; }

    public static PartCode Create(string? value)
    {
        var normalized = value?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Pattern().IsMatch(normalized))
        {
            throw new DomainException("part.invalid_code", "El código debe tener entre 3 y 30 caracteres (letras, números o guiones).");
        }
        return new PartCode(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex("^[A-Z0-9-]{3,30}$")]
    private static partial Regex Pattern();
}

public enum StockReservationStatus
{
    Pending,
    Active,
    Consumed,
    Released,
}

public enum StockMovementType
{
    In,
    Out,
}

public sealed class StockReservation : Entity
{
    private StockReservation()
    {
    }

    internal StockReservation(Guid partId, Guid serviceOrderId, Guid partUsageId, int quantity, bool active, DateTime now)
    {
        PartId = partId;
        ServiceOrderId = serviceOrderId;
        PartUsageId = partUsageId;
        Quantity = quantity;
        Status = active ? StockReservationStatus.Active : StockReservationStatus.Pending;
        CreatedAt = now;
        ActivatedAt = active ? now : null;
    }

    public Guid PartId { get; private set; }
    public Guid ServiceOrderId { get; private set; }
    public Guid PartUsageId { get; private set; }
    public int Quantity { get; private set; }
    public int QuantityConsumed { get; private set; }
    public StockReservationStatus Status { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? ActivatedAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }

    internal bool IsOpen => Status is StockReservationStatus.Pending or StockReservationStatus.Active;

    internal void Activate(DateTime now)
    {
        Status = StockReservationStatus.Active;
        ActivatedAt = now;
    }

    internal void Consume(int quantity, DateTime now)
    {
        QuantityConsumed = quantity;
        Status = StockReservationStatus.Consumed;
        ClosedAt = now;
    }

    internal void Release(DateTime now)
    {
        Status = StockReservationStatus.Released;
        ClosedAt = now;
    }
}

public sealed class StockMovement : Entity
{
    private StockMovement()
    {
    }

    internal StockMovement(Guid partId, StockMovementType type, int quantity, string reference, DateTime now)
    {
        PartId = partId;
        Type = type;
        Quantity = quantity;
        Reference = reference;
        CreatedAt = now;
    }

    public Guid PartId { get; private set; }
    public StockMovementType Type { get; private set; }
    public int Quantity { get; private set; }
    public string Reference { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }
}

public sealed record PartRegisteredDomainEvent(Guid PartId, string Code) : DomainEvent;

public sealed record StockReplenishedDomainEvent(Guid PartId, int Quantity, int Stock) : DomainEvent;

public sealed record PartReservedDomainEvent(
    Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, string PartCode, string PartName, int Quantity, decimal UnitPrice)
    : DomainEvent;

public sealed record PartReservationPendingDomainEvent(
    Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, string PartCode, string PartName, int Quantity, int Available,
    decimal UnitPrice) : DomainEvent;

public sealed record PartConsumedDomainEvent(Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, int Quantity) : DomainEvent;

public sealed record PartReservationReleasedDomainEvent(Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, Guid PartId, int Quantity)
    : DomainEvent;

public sealed record LowStockDetectedDomainEvent(Guid PartId, string PartCode, string PartName, int Available, int MinimumStock) : DomainEvent;

public sealed class Part : AggregateRoot
{
    private readonly List<StockReservation> _reservations = [];
    private readonly List<StockMovement> _movements = [];

    private Part()
    {
    }

    public PartCode Code { get; private set; } = null!;
    public string Name { get; private set; } = string.Empty;
    public decimal UnitPrice { get; private set; }
    public int Stock { get; private set; }
    public int Reserved { get; private set; }
    public int MinimumStock { get; private set; }
    public int RowVersion { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public IReadOnlyCollection<StockReservation> Reservations => _reservations;
    public IReadOnlyCollection<StockMovement> Movements => _movements;

    public int Available => Stock - Reserved;

    public static Part Register(PartCode code, string name, decimal unitPrice, int minimumStock, int initialStock, DateTime now)
    {
        var part = new Part
        {
            Code = code,
            Name = ValidName(name),
            UnitPrice = Guard.NotNegative(unitPrice, "part.invalid_price", "El precio no puede ser negativo."),
            MinimumStock = ValidMinimum(minimumStock),
            CreatedAt = now,
            UpdatedAt = now,
        };

        if (initialStock < 0)
        {
            throw new DomainException("part.invalid_quantity", "El stock inicial no puede ser negativo.");
        }

        if (initialStock > 0)
        {
            part.Stock = initialStock;
            part._movements.Add(new StockMovement(part.Id, StockMovementType.In, initialStock, "Stock inicial", now));
        }

        part.Raise(new PartRegisteredDomainEvent(part.Id, code.Value));
        return part;
    }

    public void Update(string name, decimal unitPrice, int minimumStock, DateTime now)
    {
        var availableBefore = Available;
        var minimumBefore = MinimumStock;
        Name = ValidName(name);
        UnitPrice = Guard.NotNegative(unitPrice, "part.invalid_price", "El precio no puede ser negativo.");
        MinimumStock = ValidMinimum(minimumStock);
        Touch(now);
        if (availableBefore >= minimumBefore && Available < MinimumStock)
        {
            RaiseLowStock();
        }
    }

    public void Replenish(int quantity, string? reference, DateTime now)
    {
        Guard.Positive(quantity, "part.invalid_quantity", "La cantidad a reponer debe ser mayor a cero.");
        Stock += quantity;
        _movements.Add(new StockMovement(Id, StockMovementType.In, quantity, Guard.Optional(reference) ?? "Reposición", now));
        Touch(now);
        Raise(new StockReplenishedDomainEvent(Id, quantity, Stock));
        AttendPendingReservations(now);
    }

    public void Reserve(Guid serviceOrderId, Guid partUsageId, int quantity, DateTime now)
    {
        if (_reservations.Any(r => r.PartUsageId == partUsageId))
        {
            return;
        }

        Guard.Positive(quantity, "part.invalid_quantity", "La cantidad pedida debe ser mayor a cero.");
        var availableBefore = Available;
        var canReserve = Available >= quantity;
        var reservation = new StockReservation(Id, serviceOrderId, partUsageId, quantity, canReserve, now);
        _reservations.Add(reservation);

        if (canReserve)
        {
            Reserved += quantity;
            RaiseReserved(reservation);
        }
        else
        {
            Raise(new PartReservationPendingDomainEvent(
                serviceOrderId, partUsageId, reservation.Id, Id, Code.Value, Name, quantity, Available, UnitPrice));
        }

        Touch(now);
        CheckLowStock(availableBefore);
    }

    public void ConsumeForOrder(Guid serviceOrderId, IReadOnlyDictionary<Guid, int> quantitiesUsed, DateTime now)
    {
        var availableBefore = Available;
        foreach (var reservation in OpenReservationsOf(serviceOrderId))
        {
            if (reservation.Status == StockReservationStatus.Pending)
            {
                ReleaseReservation(reservation, now);
                continue;
            }

            var used = Math.Clamp(quantitiesUsed.GetValueOrDefault(reservation.PartUsageId), 0, reservation.Quantity);
            Reserved -= reservation.Quantity;
            if (used == 0)
            {
                reservation.Release(now);
                Raise(new PartReservationReleasedDomainEvent(serviceOrderId, reservation.PartUsageId, reservation.Id, Id, reservation.Quantity));
                continue;
            }

            Stock -= used;
            _movements.Add(new StockMovement(Id, StockMovementType.Out, used, $"Orden de servicio {serviceOrderId}", now));
            reservation.Consume(used, now);
            Raise(new PartConsumedDomainEvent(serviceOrderId, reservation.PartUsageId, reservation.Id, Id, used));
            if (used < reservation.Quantity)
            {
                Raise(new PartReservationReleasedDomainEvent(
                    serviceOrderId, reservation.PartUsageId, reservation.Id, Id, reservation.Quantity - used));
            }
        }

        Touch(now);
        CheckLowStock(availableBefore);
    }

    public void ReleaseForOrder(Guid serviceOrderId, DateTime now)
    {
        foreach (var reservation in OpenReservationsOf(serviceOrderId))
        {
            ReleaseReservation(reservation, now);
        }

        Touch(now);
        AttendPendingReservations(now);
    }

    private void ReleaseReservation(StockReservation reservation, DateTime now)
    {
        if (reservation.Status == StockReservationStatus.Active)
        {
            Reserved -= reservation.Quantity;
        }

        reservation.Release(now);
        Raise(new PartReservationReleasedDomainEvent(
            reservation.ServiceOrderId, reservation.PartUsageId, reservation.Id, Id, reservation.Quantity));
    }

    private void AttendPendingReservations(DateTime now)
    {
        var pending = _reservations
            .Where(r => r.Status == StockReservationStatus.Pending)
            .OrderBy(r => r.CreatedAt)
            .ToList();

        foreach (var reservation in pending)
        {
            if (Available < reservation.Quantity)
            {
                break;
            }

            reservation.Activate(now);
            Reserved += reservation.Quantity;
            RaiseReserved(reservation);
        }
    }

    private List<StockReservation> OpenReservationsOf(Guid serviceOrderId) =>
        _reservations.Where(r => r.ServiceOrderId == serviceOrderId && r.IsOpen).ToList();

    private void RaiseReserved(StockReservation reservation) =>
        Raise(new PartReservedDomainEvent(
            reservation.ServiceOrderId, reservation.PartUsageId, reservation.Id, Id, Code.Value, Name, reservation.Quantity, UnitPrice));

    private void CheckLowStock(int availableBefore)
    {
        if (availableBefore >= MinimumStock && Available < MinimumStock)
        {
            RaiseLowStock();
        }
    }

    private void RaiseLowStock() => Raise(new LowStockDetectedDomainEvent(Id, Code.Value, Name, Available, MinimumStock));

    private void Touch(DateTime now)
    {
        UpdatedAt = now;
        RowVersion++;
    }

    private static string ValidName(string name) => Guard.Required(name, "part.name_required", "El nombre del repuesto es obligatorio.");

    private static int ValidMinimum(int minimumStock) =>
        minimumStock < 0 ? throw new DomainException("part.invalid_minimum", "El stock mínimo no puede ser negativo.") : minimumStock;
}
