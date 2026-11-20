using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Tests;

public sealed class ServiceOrderTests
{
    private const string Actor = "Carla Méndez";
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);
    private static readonly Technician Jorge = Technician.Register(Guid.NewGuid(), "Jorge Vargas", Now);

    private static ServiceOrder NewOrder()
    {
        var motorcycle = MotorcycleRef.Create(Guid.NewGuid(), Now);
        motorcycle.Update("JKAEXK40ABN000101", null, "dealer", "Kawasaki", "Ninja 400 ABS", 2026, "Verde", Guid.NewGuid(), "Marco Ruiz", Now);
        return ServiceOrder.Create("OS-000001", motorcycle, "Revisión general", 1500, Actor, Now);
    }

    private static ServiceOrder InProgressOrder()
    {
        var order = NewOrder();
        order.AssignTechnician(Jorge, Actor, Now);
        order.RegisterDiagnosis("Cambio de aceite y filtro", Actor, Now);
        order.StartWork(Actor, Now);
        return order;
    }

    private static PartUsage ReservedPart(ServiceOrder order, int quantity = 1)
    {
        var usage = order.RequestPart(Guid.NewGuid(), quantity, Actor, Now);
        order.ConfirmPartReserved(usage.Id, Guid.NewGuid(), "FIL-ACE-01", "Filtro de aceite", 45m, Now);
        return usage;
    }

    [Fact]
    public void Assigning_a_technician_moves_a_received_order_to_diagnosis()
    {
        var order = NewOrder();

        order.AssignTechnician(Jorge, Actor, Now);

        Assert.Equal(ServiceOrderStatus.Diagnosis, order.Status);
        Assert.Equal(Jorge.Id, order.TechnicianId);
    }

    [Fact]
    public void Work_cannot_start_without_a_diagnosis()
    {
        var order = NewOrder();
        order.AssignTechnician(Jorge, Actor, Now);

        var exception = Assert.Throws<DomainException>(() => order.StartWork(Actor, Now));

        Assert.Equal("service_order.diagnosis_missing", exception.Code);
    }

    [Fact]
    public void States_cannot_be_skipped()
    {
        var order = NewOrder();

        Assert.Equal("service_order.invalid_transition", Assert.Throws<DomainException>(() => order.Deliver(Actor, Now)).Code);
        Assert.Equal("service_order.invalid_transition", Assert.Throws<DomainException>(() => order.SendToQualityControl(Actor, Now)).Code);
    }

    [Fact]
    public void Parts_can_only_be_requested_while_the_order_is_in_progress()
    {
        var order = NewOrder();

        var exception = Assert.Throws<DomainException>(() => order.RequestPart(Guid.NewGuid(), 1, Actor, Now));

        Assert.Equal("service_order.invalid_transition", exception.Code);
    }

    [Fact]
    public void A_pending_part_puts_the_order_on_hold_until_it_is_reserved()
    {
        var order = InProgressOrder();
        var usage = order.RequestPart(Guid.NewGuid(), 2, Actor, Now);

        order.MarkPartPending(usage.Id, Guid.NewGuid(), "KIT-ARR-01", "Kit de arrastre", 650m, Now);
        Assert.Equal(ServiceOrderStatus.WaitingForParts, order.Status);

        order.ConfirmPartReserved(usage.Id, Guid.NewGuid(), "KIT-ARR-01", "Kit de arrastre", 650m, Now);
        Assert.Equal(ServiceOrderStatus.InProgress, order.Status);
    }

    [Fact]
    public void Quality_control_needs_work_items_and_the_usage_of_every_reserved_part()
    {
        var order = InProgressOrder();
        Assert.Equal("service_order.no_work_items", Assert.Throws<DomainException>(() => order.SendToQualityControl(Actor, Now)).Code);

        order.AddWorkItem("Cambio de aceite", 80m, Actor, Now);
        var usage = ReservedPart(order);
        Assert.Equal("service_order.part_usage_missing", Assert.Throws<DomainException>(() => order.SendToQualityControl(Actor, Now)).Code);

        order.RegisterPartUsage(usage.Id, 1, Actor, Now);
        order.SendToQualityControl(Actor, Now);
        Assert.Equal(ServiceOrderStatus.QualityControl, order.Status);
    }

    [Fact]
    public void A_rejected_quality_control_sends_the_order_back_to_in_progress()
    {
        var order = InProgressOrder();
        order.AddWorkItem("Ajuste de frenos", 120m, Actor, Now);
        order.SendToQualityControl(Actor, Now);

        order.RejectQualityControl("El freno trasero sigue flojo", Actor, Now);

        Assert.Equal(ServiceOrderStatus.InProgress, order.Status);
        Assert.Equal("El freno trasero sigue flojo", order.QualityNotes);
    }

    [Fact]
    public void Approving_quality_control_completes_the_service_with_the_used_parts()
    {
        var order = InProgressOrder();
        order.AddWorkItem("Cambio de aceite", 80m, Actor, Now);
        var usage = ReservedPart(order, quantity: 2);
        order.RegisterPartUsage(usage.Id, 1, Actor, Now);
        order.SendToQualityControl(Actor, Now);
        order.ClearDomainEvents();

        order.ApproveQualityControl("Todo en orden", Actor, Now);

        Assert.Equal(ServiceOrderStatus.Ready, order.Status);
        var completed = Assert.Single(order.DomainEvents.OfType<ServiceCompletedDomainEvent>());
        Assert.Equal(new UsedPartQuantity(usage.Id, 1), Assert.Single(completed.Parts));
        Assert.Equal(80m + 45m, order.Total);
    }

    [Fact]
    public void Delivering_a_ready_order_allows_creating_its_maintenance_record()
    {
        var order = InProgressOrder();
        order.AddWorkItem("Cambio de aceite", 80m, Actor, Now);
        order.SendToQualityControl(Actor, Now);
        order.ApproveQualityControl(null, Actor, Now);

        order.Deliver(Actor, Now);
        var record = MaintenanceRecord.FromDeliveredOrder(order, Now);

        Assert.Equal(ServiceOrderStatus.Delivered, order.Status);
        Assert.Equal("JKAEXK40ABN000101", record.MotorcycleIdentifier);
        Assert.Single(record.Works);
        Assert.Contains(record.DomainEvents, e => e is MaintenanceRecordAddedDomainEvent);
    }

    [Fact]
    public void An_order_cannot_be_cancelled_once_it_reached_quality_control()
    {
        var order = InProgressOrder();
        order.AddWorkItem("Cambio de aceite", 80m, Actor, Now);
        order.SendToQualityControl(Actor, Now);

        var exception = Assert.Throws<DomainException>(() => order.Cancel("Cliente no vino", Actor, Now));

        Assert.Equal("service_order.invalid_transition", exception.Code);
    }

    [Fact]
    public void Cancelling_an_order_in_progress_announces_it_so_parts_are_released()
    {
        var order = InProgressOrder();

        order.Cancel("El cliente retiró la moto", Actor, Now);

        Assert.Equal(ServiceOrderStatus.Cancelled, order.Status);
        Assert.Contains(order.DomainEvents, e => e is ServiceOrderCancelledDomainEvent);
    }

    [Fact]
    public async Task A_technician_cannot_have_more_than_three_orders_in_progress()
    {
        var order = NewOrder();
        order.AssignTechnician(Jorge, Actor, Now);
        var policy = new TechnicianWorkloadPolicy(new FixedWorkload(3), maxOrdersInProgress: 3);

        var exception = await Assert.ThrowsAsync<DomainException>(() => policy.EnsureCanStartAsync(order, CancellationToken.None));

        Assert.Equal("service_order.technician_overloaded", exception.Code);
    }

    private sealed class FixedWorkload(int ordersInProgress) : ITechnicianWorkload
    {
        public Task<int> CountInProgressAsync(Guid technicianId, CancellationToken cancellationToken) => Task.FromResult(ordersInProgress);
    }
}
