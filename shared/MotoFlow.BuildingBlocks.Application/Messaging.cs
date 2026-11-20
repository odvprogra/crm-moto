using MotoFlow.Contracts;

namespace MotoFlow.BuildingBlocks.Application;

public interface IMessageBus
{
    Task PublishAsync(IntegrationEvent integrationEvent, CancellationToken cancellationToken);

    Task SendAsync(string queue, IntegrationCommand command, CancellationToken cancellationToken);
}
