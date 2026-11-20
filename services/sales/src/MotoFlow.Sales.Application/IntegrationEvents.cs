using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Sales.Domain;
using Integration = MotoFlow.Contracts.Sales;

namespace MotoFlow.Sales.Application;

public sealed class SalesIntegrationEvents(IMessageBus bus) : DomainEventHandler<IDomainEvent>
{
    protected override async Task OnHandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        switch (domainEvent)
        {
            case ProspectRegisteredDomainEvent e:
                await bus.PublishAsync(new Integration.ProspectRegistered(e.CustomerId, e.FullName, e.Phone, e.Email), cancellationToken);
                break;
            case CustomerRegisteredDomainEvent e:
                await bus.PublishAsync(new Integration.CustomerRegistered(e.CustomerId, e.FullName, e.DocumentId, e.Phone, e.Email), cancellationToken);
                break;
            case CustomerContactUpdatedDomainEvent e:
                await bus.PublishAsync(new Integration.CustomerContactUpdated(e.CustomerId, e.FullName, e.Phone, e.Email), cancellationToken);
                break;
            case QuotationSentDomainEvent e:
                await bus.PublishAsync(
                    new Integration.QuotationSent(e.QuotationId, e.Number, e.CustomerId, e.MotorcycleDescription, e.Total, e.ValidUntil),
                    cancellationToken);
                break;
            case ReservationRequestedDomainEvent e:
                await bus.SendAsync(MotorcycleQueues.ReserveUnit, new ReserveUnit(e.UnitId, e.ReservationId, e.CustomerId), cancellationToken);
                break;
            case ReservationActivatedDomainEvent e:
                await bus.PublishAsync(
                    new Integration.ReservationActivated(e.ReservationId, e.CustomerId, e.UnitId, e.MotorcycleDescription, e.ExpiresAt),
                    cancellationToken);
                break;
            case ReservationExpiredDomainEvent e:
                await bus.PublishAsync(
                    new Integration.ReservationExpired(e.ReservationId, e.CustomerId, e.UnitId, e.MotorcycleDescription), cancellationToken);
                await bus.SendAsync(MotorcycleQueues.ReleaseUnit, new ReleaseUnit(e.UnitId, e.ReservationId, null, "Reserva vencida"), cancellationToken);
                break;
            case ReservationCancelledDomainEvent e:
                await bus.SendAsync(MotorcycleQueues.ReleaseUnit, new ReleaseUnit(e.UnitId, e.ReservationId, null, e.Reason), cancellationToken);
                break;
            case SaleConfirmedDomainEvent e:
                await bus.PublishAsync(
                    new Integration.SaleConfirmed(e.SaleId, e.Number, e.CustomerId, e.UnitId, e.MotorcycleDescription, e.Total), cancellationToken);
                await bus.SendAsync(
                    MotorcycleQueues.MarkUnitAsSold, new MarkUnitAsSold(e.UnitId, e.ReservationId, e.SaleId, e.CustomerId), cancellationToken);
                break;
            case MotorcycleDeliveredDomainEvent e:
                await bus.PublishAsync(
                    new Integration.MotorcycleDelivered(e.SaleId, e.Number, e.CustomerId, e.UnitId, e.MotorcycleDescription, e.DeliveredAt),
                    cancellationToken);
                await bus.SendAsync(
                    MotorcycleQueues.DeliverUnit, new DeliverUnit(e.UnitId, e.SaleId, e.CustomerId, e.CustomerName), cancellationToken);
                break;
            case SaleCancelledDomainEvent e:
                await bus.PublishAsync(
                    new Integration.SaleCancelled(e.SaleId, e.Number, e.CustomerId, e.UnitId, e.MotorcycleDescription, e.Reason),
                    cancellationToken);
                await bus.SendAsync(MotorcycleQueues.ReleaseUnit, new ReleaseUnit(e.UnitId, null, e.SaleId, e.Reason), cancellationToken);
                break;
        }
    }
}
