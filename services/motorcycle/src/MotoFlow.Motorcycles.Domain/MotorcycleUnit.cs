using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Motorcycles.Domain;

public enum UnitOrigin
{
    Dealer,
    External,
}

public enum UnitStatus
{
    Available,
    Reserved,
    Sold,
    Delivered,
    External,
}

public sealed record VersionSnapshot(Guid VersionId, string Brand, string Model, string Version, decimal BasePrice);

public sealed record UnitRegisteredDomainEvent(Guid UnitId, string Vin) : DomainEvent;

public sealed record ExternalMotorcycleRegisteredDomainEvent(Guid UnitId, string Identifier, Guid OwnerId) : DomainEvent;

public sealed record MotorcycleReservedDomainEvent(Guid UnitId, Guid ReservationId, string? Vin) : DomainEvent;

public sealed record MotorcycleReservationRejectedDomainEvent(Guid UnitId, Guid ReservationId, string Reason) : DomainEvent;

public sealed record MotorcycleReleasedDomainEvent(Guid UnitId, Guid? ReservationId, Guid? SaleId) : DomainEvent;

public sealed record MotorcycleSoldDomainEvent(Guid UnitId, Guid SaleId, string? Vin) : DomainEvent;

public sealed record OwnerAssignedDomainEvent(
    Guid UnitId,
    string? Vin,
    string? SerialNumber,
    UnitOrigin Origin,
    string Brand,
    string Model,
    int Year,
    string Color,
    Guid OwnerId,
    string OwnerName,
    Guid? SaleId) : DomainEvent;

public sealed class MotorcycleUnit : AggregateRoot
{
    private const int FirstModelYear = 1950;

    private MotorcycleUnit()
    {
    }

    public UnitOrigin Origin { get; private set; }
    public Guid? VersionId { get; private set; }
    public Vin? Vin { get; private set; }
    public SerialNumber? SerialNumber { get; private set; }
    public string Brand { get; private set; } = string.Empty;
    public string Model { get; private set; } = string.Empty;
    public string? VersionName { get; private set; }
    public string Color { get; private set; } = string.Empty;
    public int Year { get; private set; }
    public decimal? Price { get; private set; }
    public UnitStatus Status { get; private set; }
    public Guid? OwnerId { get; private set; }
    public string? OwnerName { get; private set; }
    public Guid? ReservationId { get; private set; }
    public Guid? CustomerId { get; private set; }
    public Guid? SaleId { get; private set; }
    public int RowVersion { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public string Identifier => Vin?.Value ?? SerialNumber?.Value ?? string.Empty;

    private UnitState State => UnitState.For(Status);

    public static MotorcycleUnit RegisterDealerUnit(VersionSnapshot version, Vin vin, string color, int year, decimal? price, DateTime now)
    {
        var unit = new MotorcycleUnit
        {
            Origin = UnitOrigin.Dealer,
            VersionId = version.VersionId,
            Vin = vin,
            Brand = version.Brand,
            Model = version.Model,
            VersionName = version.Version,
            Color = Guard.Required(color, "motorcycle.color_required", "El color es obligatorio."),
            Year = ValidYear(year, now),
            Price = Guard.NotNegative(price ?? version.BasePrice, "motorcycle.invalid_price", "El precio no puede ser negativo."),
            Status = UnitStatus.Available,
            CreatedAt = now,
            UpdatedAt = now,
        };
        unit.Raise(new UnitRegisteredDomainEvent(unit.Id, vin.Value));
        return unit;
    }

    public static MotorcycleUnit RegisterExternal(
        Vin? vin,
        SerialNumber? serialNumber,
        string brand,
        string model,
        int year,
        string color,
        Guid ownerId,
        string ownerName,
        DateTime now)
    {
        if (vin is null && serialNumber is null)
        {
            throw new DomainException("motorcycle.identifier_required", "Indica el VIN o el número de serie de la moto.");
        }

        if (ownerId == Guid.Empty)
        {
            throw new DomainException("motorcycle.owner_required", "La moto externa necesita un propietario.");
        }

        var unit = new MotorcycleUnit
        {
            Origin = UnitOrigin.External,
            Vin = vin,
            SerialNumber = serialNumber,
            Brand = Guard.Required(brand, "motorcycle.brand_required", "La marca es obligatoria."),
            Model = Guard.Required(model, "motorcycle.model_required", "El modelo es obligatorio."),
            Color = Guard.Required(color, "motorcycle.color_required", "El color es obligatorio."),
            Year = ValidYear(year, now),
            Status = UnitStatus.External,
            OwnerId = ownerId,
            OwnerName = Guard.Required(ownerName, "motorcycle.owner_required", "El nombre del propietario es obligatorio."),
            CreatedAt = now,
            UpdatedAt = now,
        };
        unit.Raise(new ExternalMotorcycleRegisteredDomainEvent(unit.Id, unit.Identifier, ownerId));
        unit.RaiseOwnerAssigned(saleId: null);
        return unit;
    }

    public void RequestReservation(Guid reservationId, Guid customerId, DateTime now) =>
        State.RequestReservation(this, reservationId, customerId, now);

    public void Release(Guid? reservationId, Guid? saleId, DateTime now) =>
        State.Release(this, reservationId, saleId, now);

    public void MarkAsSold(Guid reservationId, Guid saleId, DateTime now) =>
        State.MarkAsSold(this, reservationId, saleId, now);

    public void Deliver(Guid saleId, Guid ownerId, string ownerName, DateTime now) =>
        State.Deliver(this, saleId, ownerId, ownerName, now);

    internal void ApplyReserved(Guid reservationId, Guid customerId, DateTime now)
    {
        ReservationId = reservationId;
        CustomerId = customerId;
        MoveTo(UnitStatus.Reserved, now);
        Raise(new MotorcycleReservedDomainEvent(Id, reservationId, Vin?.Value));
    }

    internal void RejectReservation(Guid reservationId, string reason) =>
        Raise(new MotorcycleReservationRejectedDomainEvent(Id, reservationId, reason));

    internal void ApplyReleased(DateTime now)
    {
        var releasedReservation = ReservationId;
        var releasedSale = SaleId;
        ReservationId = null;
        CustomerId = null;
        SaleId = null;
        MoveTo(UnitStatus.Available, now);
        Raise(new MotorcycleReleasedDomainEvent(Id, releasedReservation, releasedSale));
    }

    internal void ApplySold(Guid saleId, DateTime now)
    {
        SaleId = saleId;
        MoveTo(UnitStatus.Sold, now);
        Raise(new MotorcycleSoldDomainEvent(Id, saleId, Vin?.Value));
    }

    internal void ApplyDelivered(Guid ownerId, string ownerName, DateTime now)
    {
        OwnerId = ownerId;
        OwnerName = Guard.Required(ownerName, "motorcycle.owner_required", "El nombre del propietario es obligatorio.");
        MoveTo(UnitStatus.Delivered, now);
        RaiseOwnerAssigned(SaleId);
    }

    private void RaiseOwnerAssigned(Guid? saleId) =>
        Raise(new OwnerAssignedDomainEvent(
            Id, Vin?.Value, SerialNumber?.Value, Origin, Brand, VersionName is null ? Model : $"{Model} {VersionName}",
            Year, Color, OwnerId ?? Guid.Empty, OwnerName ?? string.Empty, saleId));

    private void MoveTo(UnitStatus status, DateTime now)
    {
        Status = status;
        UpdatedAt = now;
        RowVersion++;
    }

    private static int ValidYear(int year, DateTime now)
    {
        if (year < FirstModelYear || year > now.Year + 1)
        {
            throw new DomainException("motorcycle.invalid_year", $"El año debe estar entre {FirstModelYear} y {now.Year + 1}.");
        }
        return year;
    }
}
