using Microsoft.Extensions.DependencyInjection;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.BuildingBlocks.Application;

public interface IDomainEventHandler
{
    bool CanHandle(IDomainEvent domainEvent);

    Task HandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken);
}

public abstract class DomainEventHandler<TEvent> : IDomainEventHandler where TEvent : IDomainEvent
{
    public bool CanHandle(IDomainEvent domainEvent) => domainEvent is TEvent;

    public Task HandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken) =>
        OnHandleAsync((TEvent)domainEvent, cancellationToken);

    protected abstract Task OnHandleAsync(TEvent domainEvent, CancellationToken cancellationToken);
}

public interface IDomainEventDispatcher
{
    Task DispatchAsync(IDomainEvent domainEvent, CancellationToken cancellationToken);
}

public sealed class DomainEventDispatcher(IServiceProvider serviceProvider) : IDomainEventDispatcher
{
    public async Task DispatchAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        foreach (var handler in serviceProvider.GetServices<IDomainEventHandler>())
        {
            if (handler.CanHandle(domainEvent))
            {
                await handler.HandleAsync(domainEvent, cancellationToken);
            }
        }
    }
}
