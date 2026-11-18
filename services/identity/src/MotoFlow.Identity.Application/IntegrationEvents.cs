using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts;
using MotoFlow.Contracts.Identity;
using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Application;

public sealed class IdentityIntegrationEvents(IMessageBus bus) : DomainEventHandler<IDomainEvent>
{
    protected override Task OnHandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        IntegrationEvent? integrationEvent = domainEvent switch
        {
            UserRegisteredDomainEvent e => new UserRegistered(e.UserId, e.FullName, e.Email, e.Roles),
            UserRolesChangedDomainEvent e => new UserRoleChanged(e.UserId, e.FullName, e.Roles),
            UserDeactivatedDomainEvent e => new UserDeactivated(e.UserId),
            _ => null,
        };

        return integrationEvent is null ? Task.CompletedTask : bus.PublishAsync(integrationEvent, cancellationToken);
    }
}
