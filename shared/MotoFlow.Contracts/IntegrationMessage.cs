namespace MotoFlow.Contracts;

public abstract record IntegrationMessage
{
    public Guid EventId { get; set; } = Guid.CreateVersion7();
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
    public Guid CorrelationId { get; set; }
    public string Producer { get; set; } = string.Empty;
    public int Version { get; set; } = 1;
}

public abstract record IntegrationEvent : IntegrationMessage;

public abstract record IntegrationCommand : IntegrationMessage;
