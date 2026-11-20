using System.Text.Json;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts;
using MotoFlow.Contracts.Workshop;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Application;

public sealed record UpsertMotorcycleRefCommand(
    Guid UnitId, string? Vin, string? SerialNumber, string Origin, string Brand, string Model, int Year, string Color,
    Guid OwnerId, string OwnerName) : IRequest;

public sealed record SyncTechnicianCommand(Guid UserId, string FullName, IReadOnlyList<string> Roles) : IRequest;

public sealed record DeactivateTechnicianCommand(Guid UserId) : IRequest;

public sealed record PartReservationUpdate(
    Guid ServiceOrderId, Guid PartUsageId, Guid ReservationId, string PartCode, string PartName, decimal UnitPrice);

public sealed record ConfirmPartReservedCommand(PartReservationUpdate Update) : IRequest;

public sealed record MarkPartPendingCommand(PartReservationUpdate Update) : IRequest;

public sealed record MarkPartConsumedCommand(Guid ServiceOrderId, Guid PartUsageId, int Quantity) : IRequest;

public sealed record MarkPartReleasedCommand(Guid ServiceOrderId, Guid PartUsageId) : IRequest;

public sealed class SynchronizationHandlers(
    IMotorcycleRefRepository motorcycles,
    ITechnicianRepository technicians,
    IServiceOrderRepository orders,
    IUnitOfWork unitOfWork,
    TimeProvider clock) :
    IRequestHandler<UpsertMotorcycleRefCommand>,
    IRequestHandler<SyncTechnicianCommand>,
    IRequestHandler<DeactivateTechnicianCommand>,
    IRequestHandler<ConfirmPartReservedCommand>,
    IRequestHandler<MarkPartPendingCommand>,
    IRequestHandler<MarkPartConsumedCommand>,
    IRequestHandler<MarkPartReleasedCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task Handle(UpsertMotorcycleRefCommand command, CancellationToken cancellationToken)
    {
        var motorcycle = await motorcycles.GetAsync(command.UnitId, cancellationToken);
        if (motorcycle is null)
        {
            motorcycle = MotorcycleRef.Create(command.UnitId, Now);
            motorcycles.Add(motorcycle);
        }

        motorcycle.Update(
            command.Vin, command.SerialNumber, command.Origin, command.Brand, command.Model, command.Year, command.Color,
            command.OwnerId, command.OwnerName, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(SyncTechnicianCommand command, CancellationToken cancellationToken)
    {
        var technician = await technicians.GetAsync(command.UserId, cancellationToken);
        var isTechnician = command.Roles.Contains(Roles.Technician);

        if (technician is null && isTechnician)
        {
            technicians.Add(Technician.Register(command.UserId, command.FullName, Now));
        }
        else if (technician is not null && isTechnician)
        {
            technician.Activate(command.FullName);
        }
        else
        {
            technician?.Deactivate();
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(DeactivateTechnicianCommand command, CancellationToken cancellationToken)
    {
        var technician = await technicians.GetAsync(command.UserId, cancellationToken);
        technician?.Deactivate();
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(ConfirmPartReservedCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.Update.ServiceOrderId, order => order.ConfirmPartReserved(
            command.Update.PartUsageId, command.Update.ReservationId, command.Update.PartCode, command.Update.PartName,
            command.Update.UnitPrice, Now), cancellationToken);

    public Task Handle(MarkPartPendingCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.Update.ServiceOrderId, order => order.MarkPartPending(
            command.Update.PartUsageId, command.Update.ReservationId, command.Update.PartCode, command.Update.PartName,
            command.Update.UnitPrice, Now), cancellationToken);

    public Task Handle(MarkPartConsumedCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.MarkPartConsumed(command.PartUsageId, command.Quantity), cancellationToken);

    public Task Handle(MarkPartReleasedCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.MarkPartReleased(command.PartUsageId), cancellationToken);

    private async Task ChangeAsync(Guid orderId, Action<ServiceOrder> change, CancellationToken cancellationToken)
    {
        var order = await orders.GetAsync(orderId, cancellationToken) ?? throw WorkshopErrors.OrderNotFound();
        change(order);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed class WorkshopIntegrationEvents(IMessageBus bus) : DomainEventHandler<IDomainEvent>
{
    protected override Task OnHandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        IntegrationEvent? integrationEvent = domainEvent switch
        {
            ServiceOrderCreatedDomainEvent e => new ServiceOrderCreated(
                e.ServiceOrderId, e.Number, e.MotorcycleId, e.MotorcycleIdentifier, e.MotorcycleDescription, e.OwnerId, e.OwnerName),
            TechnicianAssignedDomainEvent e => new TechnicianAssigned(e.ServiceOrderId, e.Number, e.TechnicianId, e.TechnicianName),
            ServiceOrderStatusChangedDomainEvent e => new ServiceOrderStatusChanged(
                e.ServiceOrderId, e.Number, e.OwnerId, e.MotorcycleDescription, StatusCode(e.From), StatusCode(e.To)),
            PartRequestedDomainEvent e => new PartRequested(e.ServiceOrderId, e.PartUsageId, e.PartId, e.Quantity),
            ServiceCompletedDomainEvent e => new ServiceCompleted(
                e.ServiceOrderId, e.Number, e.OwnerId, e.MotorcycleDescription,
                e.Parts.Select(p => new UsedPart(p.PartUsageId, p.QuantityUsed)).ToList()),
            ServiceOrderDeliveredDomainEvent e => new ServiceOrderDelivered(e.ServiceOrderId, e.Number, e.OwnerId, e.MotorcycleDescription),
            ServiceOrderCancelledDomainEvent e => new ServiceOrderCancelled(
                e.ServiceOrderId, e.Number, e.OwnerId, e.MotorcycleDescription, e.Reason),
            _ => null,
        };

        return integrationEvent is null ? Task.CompletedTask : bus.PublishAsync(integrationEvent, cancellationToken);
    }

    private static string StatusCode(ServiceOrderStatus status) => JsonNamingPolicy.SnakeCaseLower.ConvertName(status.ToString());
}
