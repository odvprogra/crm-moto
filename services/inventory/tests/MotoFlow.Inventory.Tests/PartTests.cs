using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Inventory.Domain;

namespace MotoFlow.Inventory.Tests;

public sealed class PartTests
{
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);
    private static readonly Guid Order = Guid.NewGuid();

    private static Part NewPart(int stock, int minimum = 2)
    {
        var part = Part.Register(PartCode.Create("fil-ace-01"), "Filtro de aceite", 45m, minimum, stock, Now);
        part.ClearDomainEvents();
        return part;
    }

    [Fact]
    public void Reserving_with_enough_stock_increases_the_reserved_quantity()
    {
        var part = NewPart(stock: 10);

        part.Reserve(Order, Guid.NewGuid(), 3, Now);

        Assert.Equal(3, part.Reserved);
        Assert.Equal(7, part.Available);
        Assert.Contains(part.DomainEvents, e => e is PartReservedDomainEvent);
    }

    [Fact]
    public void A_reservation_is_all_or_nothing_and_stays_pending_without_stock()
    {
        var part = NewPart(stock: 2);

        part.Reserve(Order, Guid.NewGuid(), 4, Now);

        Assert.Equal(0, part.Reserved);
        Assert.Equal(2, part.Available);
        var pending = Assert.IsType<PartReservationPendingDomainEvent>(Assert.Single(part.DomainEvents));
        Assert.Equal(2, pending.Available);
    }

    [Fact]
    public void Replenishing_stock_attends_pending_requests_in_arrival_order()
    {
        var part = NewPart(stock: 0, minimum: 0);
        var first = Guid.NewGuid();
        var second = Guid.NewGuid();
        part.Reserve(Order, first, 2, Now);
        part.Reserve(Guid.NewGuid(), second, 3, Now.AddMinutes(1));
        part.ClearDomainEvents();

        part.Replenish(4, "Compra", Now.AddHours(1));

        var reserved = part.DomainEvents.OfType<PartReservedDomainEvent>().ToList();
        Assert.Equal(first, Assert.Single(reserved).PartUsageId);
        Assert.Equal(2, part.Reserved);
        Assert.Equal(2, part.Available);
    }

    [Fact]
    public void Completing_the_service_consumes_what_was_used_and_releases_the_rest()
    {
        var part = NewPart(stock: 10);
        var usage = Guid.NewGuid();
        part.Reserve(Order, usage, 3, Now);
        part.ClearDomainEvents();

        part.ConsumeForOrder(Order, new Dictionary<Guid, int> { [usage] = 2 }, Now);

        Assert.Equal(8, part.Stock);
        Assert.Equal(0, part.Reserved);
        Assert.Equal(2, part.DomainEvents.OfType<PartConsumedDomainEvent>().Single().Quantity);
        Assert.Equal(1, part.DomainEvents.OfType<PartReservationReleasedDomainEvent>().Single().Quantity);
    }

    [Fact]
    public void Cancelling_the_order_releases_its_reservations()
    {
        var part = NewPart(stock: 5);
        part.Reserve(Order, Guid.NewGuid(), 3, Now);

        part.ReleaseForOrder(Order, Now);

        Assert.Equal(0, part.Reserved);
        Assert.Equal(5, part.Stock);
        Assert.Contains(part.DomainEvents, e => e is PartReservationReleasedDomainEvent);
    }

    [Fact]
    public void Low_stock_is_detected_when_the_available_quantity_crosses_the_minimum()
    {
        var part = NewPart(stock: 5, minimum: 3);

        part.Reserve(Order, Guid.NewGuid(), 1, Now);
        Assert.DoesNotContain(part.DomainEvents, e => e is LowStockDetectedDomainEvent);

        part.Reserve(Order, Guid.NewGuid(), 2, Now);
        Assert.Contains(part.DomainEvents, e => e is LowStockDetectedDomainEvent);
    }

    [Fact]
    public void The_same_part_usage_is_reserved_only_once()
    {
        var part = NewPart(stock: 10);
        var usage = Guid.NewGuid();

        part.Reserve(Order, usage, 2, Now);
        part.Reserve(Order, usage, 2, Now);

        Assert.Equal(2, part.Reserved);
    }

    [Fact]
    public void Replenishing_requires_a_positive_quantity()
    {
        var part = NewPart(stock: 1);

        Assert.Equal("part.invalid_quantity", Assert.Throws<DomainException>(() => part.Replenish(0, null, Now)).Code);
    }
}
