namespace MotoFlow.BuildingBlocks.Application;

public interface ICorrelationContext
{
    Guid CorrelationId { get; }
    void Use(Guid correlationId);
}

public sealed class CorrelationContext : ICorrelationContext
{
    public Guid CorrelationId { get; private set; } = Guid.CreateVersion7();

    public void Use(Guid correlationId)
    {
        if (correlationId != Guid.Empty)
        {
            CorrelationId = correlationId;
        }
    }
}
