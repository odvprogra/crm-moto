using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Tests;

public sealed class MotorcycleUnitTests
{
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);
    private static readonly Guid Reservation = Guid.NewGuid();
    private static readonly Guid Customer = Guid.NewGuid();
    private static readonly Guid SaleId = Guid.NewGuid();

    private static MotorcycleUnit NewUnit()
    {
        var version = new VersionSnapshot(Guid.NewGuid(), "Kawasaki", "Ninja 400", "ABS", 52900m);
        var unit = MotorcycleUnit.RegisterDealerUnit(version, Vin.Create("JKAEXK40ABN000101"), "Verde", 2026, null, Now);
        unit.ClearDomainEvents();
        return unit;
    }

    [Theory]
    [InlineData("SHORT")]
    [InlineData("JKAEXK40ABN00010I")]
    [InlineData("JKAEXK40ABN0001011")]
    public void A_vin_must_have_17_valid_characters(string value)
    {
        Assert.Equal("motorcycle.invalid_vin", Assert.Throws<DomainException>(() => Vin.Create(value)).Code);
    }

    [Fact]
    public void A_new_dealer_unit_is_available_and_uses_the_version_price()
    {
        var unit = NewUnit();

        Assert.Equal(UnitStatus.Available, unit.Status);
        Assert.Equal(52900m, unit.Price);
    }

    [Fact]
    public void Reserving_an_available_unit_blocks_it_for_that_reservation()
    {
        var unit = NewUnit();

        unit.RequestReservation(Reservation, Customer, Now);

        Assert.Equal(UnitStatus.Reserved, unit.Status);
        Assert.IsType<MotorcycleReservedDomainEvent>(Assert.Single(unit.DomainEvents));
    }

    [Fact]
    public void A_reserved_unit_rejects_a_second_reservation()
    {
        var unit = NewUnit();
        unit.RequestReservation(Reservation, Customer, Now);
        unit.ClearDomainEvents();

        unit.RequestReservation(Guid.NewGuid(), Guid.NewGuid(), Now);

        Assert.Equal(Reservation, unit.ReservationId);
        Assert.IsType<MotorcycleReservationRejectedDomainEvent>(Assert.Single(unit.DomainEvents));
    }

    [Fact]
    public void Releasing_the_reservation_makes_the_unit_available_again()
    {
        var unit = NewUnit();
        unit.RequestReservation(Reservation, Customer, Now);

        unit.Release(Reservation, null, Now);

        Assert.Equal(UnitStatus.Available, unit.Status);
        Assert.Null(unit.ReservationId);
    }

    [Fact]
    public void A_unit_follows_reserved_sold_delivered_and_gets_its_owner_on_delivery()
    {
        var unit = NewUnit();
        unit.RequestReservation(Reservation, Customer, Now);
        unit.MarkAsSold(Reservation, SaleId, Now);
        Assert.Null(unit.OwnerId);

        unit.Deliver(SaleId, Customer, "Carlos Méndez", Now);

        Assert.Equal(UnitStatus.Delivered, unit.Status);
        Assert.Equal(Customer, unit.OwnerId);
        Assert.Contains(unit.DomainEvents, e => e is OwnerAssignedDomainEvent owner && owner.OwnerName == "Carlos Méndez");
    }

    [Fact]
    public void An_available_unit_cannot_be_sold_without_a_reservation()
    {
        var unit = NewUnit();

        var exception = Assert.Throws<DomainException>(() => unit.MarkAsSold(Reservation, SaleId, Now));

        Assert.Equal("motorcycle.invalid_transition", exception.Code);
    }

    [Fact]
    public void An_external_motorcycle_has_an_owner_and_cannot_be_reserved()
    {
        var owner = Guid.NewGuid();
        var unit = MotorcycleUnit.RegisterExternal(
            null, SerialNumber.Create("ser-12345"), "Bajaj", "Pulsar 200", 2020, "Negro", owner, "Lucía Rocha", Now);
        unit.ClearDomainEvents();

        unit.RequestReservation(Reservation, Customer, Now);

        Assert.Equal(UnitStatus.External, unit.Status);
        Assert.Equal("SER-12345", unit.Identifier);
        Assert.IsType<MotorcycleReservationRejectedDomainEvent>(Assert.Single(unit.DomainEvents));
    }

    [Fact]
    public void An_external_motorcycle_needs_a_vin_or_serial_number()
    {
        var exception = Assert.Throws<DomainException>(() =>
            MotorcycleUnit.RegisterExternal(null, null, "Bajaj", "Pulsar", 2020, "Negro", Guid.NewGuid(), "Lucía", Now));

        Assert.Equal("motorcycle.identifier_required", exception.Code);
    }
}
