using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Contracts;

namespace MotoFlow.BuildingBlocks.Infrastructure;

public sealed record MessagingOptions(string ServiceName);

public sealed class MassTransitMessageBus(
    IPublishEndpoint publishEndpoint,
    ISendEndpointProvider sendEndpointProvider,
    ICorrelationContext correlation,
    MessagingOptions options) : IMessageBus
{
    public Task PublishAsync(IntegrationEvent integrationEvent, CancellationToken cancellationToken)
    {
        Stamp(integrationEvent);
        return publishEndpoint.Publish(
            integrationEvent,
            integrationEvent.GetType(),
            context => Correlate(context, integrationEvent),
            cancellationToken);
    }

    public async Task SendAsync(string queue, IntegrationCommand command, CancellationToken cancellationToken)
    {
        Stamp(command);
        var endpoint = await sendEndpointProvider.GetSendEndpoint(new Uri($"queue:{queue}"));
        await endpoint.Send(command, command.GetType(), context => Correlate(context, command), cancellationToken);
    }

    private void Stamp(IntegrationMessage message)
    {
        message.CorrelationId = correlation.CorrelationId;
        message.Producer = options.ServiceName;
    }

    private static void Correlate(SendContext context, IntegrationMessage message)
    {
        context.MessageId = message.EventId;
        context.CorrelationId = message.CorrelationId;
    }
}

public abstract class MotoFlowConsumer<TMessage>(ICorrelationContext correlation, ILogger logger) : IConsumer<TMessage>
    where TMessage : IntegrationMessage
{
    public async Task Consume(ConsumeContext<TMessage> context)
    {
        correlation.Use(context.Message.CorrelationId);
        using var scope = logger.BeginScope(new Dictionary<string, object>
        {
            ["CorrelationId"] = correlation.CorrelationId,
        });
        logger.LogInformation("Consuming {Message} {EventId}", typeof(TMessage).Name, context.Message.EventId);
        await HandleAsync(context.Message, context.CancellationToken);
    }

    protected abstract Task HandleAsync(TMessage message, CancellationToken cancellationToken);
}

public static class MessagingExtensions
{
    public static IServiceCollection AddMotoFlowMessaging<TContext>(
        this IServiceCollection services,
        IConfiguration configuration,
        string serviceName,
        Action<IBusRegistrationConfigurator>? configureConsumers = null)
        where TContext : DbContext
    {
        services.AddSingleton(new MessagingOptions(serviceName));
        services.AddScoped<IMessageBus, MassTransitMessageBus>();

        services.AddMassTransit(bus =>
        {
            bus.SetEndpointNameFormatter(new KebabCaseEndpointNameFormatter(serviceName, false));
            configureConsumers?.Invoke(bus);

            bus.AddEntityFrameworkOutbox<TContext>(outbox =>
            {
                outbox.UsePostgres();
                outbox.UseBusOutbox();
                outbox.QueryDelay = TimeSpan.FromSeconds(1);
            });

            bus.AddConfigureEndpointsCallback((context, _, endpoint) =>
            {
                endpoint.UseMessageRetry(retry => retry.Intervals(500, 2000, 5000));
                endpoint.UseEntityFrameworkOutbox<TContext>(context);
            });

            bus.UsingRabbitMq((context, rabbit) =>
            {
                rabbit.Host(
                    configuration["RabbitMq:Host"] ?? "localhost",
                    configuration["RabbitMq:VirtualHost"] ?? "/",
                    host =>
                    {
                        host.Username(configuration["RabbitMq:Username"] ?? "guest");
                        host.Password(configuration["RabbitMq:Password"] ?? "guest");
                    });
                rabbit.ConfigureEndpoints(context);
            });
        });

        return services;
    }
}
