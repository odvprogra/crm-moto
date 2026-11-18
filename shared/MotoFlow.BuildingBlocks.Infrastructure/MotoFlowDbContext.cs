using MassTransit;
using Microsoft.EntityFrameworkCore;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.BuildingBlocks.Infrastructure;

public abstract class MotoFlowDbContext(DbContextOptions options, IDomainEventDispatcher? dispatcher)
    : DbContext(options), IUnitOfWork
{
    private const int MaxDispatchRounds = 10;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.AddInboxStateEntity();
        modelBuilder.AddOutboxMessageEntity();
        modelBuilder.AddOutboxStateEntity();
        modelBuilder.ApplyConfigurationsFromAssembly(GetType().Assembly);

        var clientGeneratedKeys = modelBuilder.Model.GetEntityTypes()
            .Where(type => typeof(Entity).IsAssignableFrom(type.ClrType))
            .Select(type => type.FindProperty(nameof(Entity.Id)))
            .OfType<Microsoft.EntityFrameworkCore.Metadata.IMutableProperty>();
        foreach (var key in clientGeneratedKeys)
        {
            key.ValueGenerated = Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.Never;
        }
    }

    async Task IUnitOfWork.SaveChangesAsync(CancellationToken cancellationToken) =>
        await SaveChangesAsync(cancellationToken);

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        await DispatchDomainEventsAsync(cancellationToken);
        try
        {
            return await base.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConflictException(
                "concurrency_conflict",
                "El registro cambió mientras lo editabas. Vuelve a cargarlo e inténtalo de nuevo.");
        }
    }

    private async Task DispatchDomainEventsAsync(CancellationToken cancellationToken)
    {
        if (dispatcher is null)
        {
            return;
        }

        for (var round = 0; round < MaxDispatchRounds; round++)
        {
            var aggregates = ChangeTracker.Entries<AggregateRoot>()
                .Select(entry => entry.Entity)
                .Where(aggregate => aggregate.DomainEvents.Count > 0)
                .ToList();

            if (aggregates.Count == 0)
            {
                return;
            }

            var domainEvents = aggregates.SelectMany(aggregate => aggregate.DomainEvents).ToList();
            aggregates.ForEach(aggregate => aggregate.ClearDomainEvents());

            foreach (var domainEvent in domainEvents)
            {
                await dispatcher.DispatchAsync(domainEvent, cancellationToken);
            }
        }

        throw new InvalidOperationException("Domain events kept producing new events after several rounds.");
    }
}
