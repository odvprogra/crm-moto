using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Application;

public sealed class MotorcycleIntegrationEvents(IMessageBus bus) : DomainEventHandler<IDomainEvent>
{
    protected override Task OnHandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        IntegrationEvent? integrationEvent = domainEvent switch
        {
            MotorcycleReservedDomainEvent e => new MotorcycleReserved(e.UnitId, e.ReservationId, e.Vin),
            MotorcycleReservationRejectedDomainEvent e => new MotorcycleReservationRejected(e.UnitId, e.ReservationId, e.Reason),
            MotorcycleReleasedDomainEvent e => new MotorcycleReleased(e.UnitId, e.ReservationId, e.SaleId),
            MotorcycleSoldDomainEvent e => new MotorcycleSold(e.UnitId, e.SaleId, e.Vin),
            OwnerAssignedDomainEvent e => new OwnerAssigned(
                e.UnitId, e.Vin, e.SerialNumber, e.Origin == UnitOrigin.Dealer ? "dealer" : "external",
                e.Brand, e.Model, e.Year, e.Color, e.OwnerId, e.OwnerName, e.SaleId),
            _ => null,
        };

        return integrationEvent is null ? Task.CompletedTask : bus.PublishAsync(integrationEvent, cancellationToken);
    }
}
