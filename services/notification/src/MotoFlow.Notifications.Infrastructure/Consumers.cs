using MediatR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts;
using MotoFlow.Contracts.Inventory;
using MotoFlow.Contracts.Sales;
using MotoFlow.Contracts.Workshop;
using MotoFlow.Notifications.Application;
using MotoFlow.Notifications.Domain;

namespace MotoFlow.Notifications.Infrastructure;

public abstract class CustomerNotificationConsumer<TEvent>(ISender sender, ICorrelationContext correlation, ILogger logger)
    : MotoFlowConsumer<TEvent>(correlation, logger) where TEvent : IntegrationEvent
{
    protected abstract Guid CustomerOf(TEvent message);

    protected abstract NotificationContent? ContentOf(TEvent message);

    protected override Task HandleAsync(TEvent message, CancellationToken cancellationToken) =>
        ContentOf(message) is { } content
            ? sender.Send(new NotifyCustomerCommand(CustomerOf(message), content, typeof(TEvent).Name, message.EventId), cancellationToken)
            : Task.CompletedTask;
}

public sealed class ProspectRegisteredConsumer(ISender sender, ICorrelationContext correlation, ILogger<ProspectRegisteredConsumer> logger)
    : MotoFlowConsumer<ProspectRegistered>(correlation, logger)
{
    protected override Task HandleAsync(ProspectRegistered m, CancellationToken cancellationToken) =>
        sender.Send(new UpsertContactCommand(m.CustomerId, m.FullName, m.Phone, m.Email), cancellationToken);
}

public sealed class CustomerRegisteredConsumer(ISender sender, ICorrelationContext correlation, ILogger<CustomerRegisteredConsumer> logger)
    : MotoFlowConsumer<CustomerRegistered>(correlation, logger)
{
    protected override Task HandleAsync(CustomerRegistered m, CancellationToken cancellationToken) =>
        sender.Send(new UpsertContactCommand(m.CustomerId, m.FullName, m.Phone, m.Email), cancellationToken);
}

public sealed class CustomerContactUpdatedConsumer(ISender sender, ICorrelationContext correlation, ILogger<CustomerContactUpdatedConsumer> logger)
    : MotoFlowConsumer<CustomerContactUpdated>(correlation, logger)
{
    protected override Task HandleAsync(CustomerContactUpdated m, CancellationToken cancellationToken) =>
        sender.Send(new UpsertContactCommand(m.CustomerId, m.FullName, m.Phone, m.Email), cancellationToken);
}

public sealed class QuotationSentConsumer(ISender s, ICorrelationContext c, ILogger<QuotationSentConsumer> l) : CustomerNotificationConsumer<QuotationSent>(s, c, l)
{
    protected override Guid CustomerOf(QuotationSent m) => m.CustomerId;
    protected override NotificationContent ContentOf(QuotationSent m) => NotificationTemplates.For(m);
}

public sealed class ReservationActivatedConsumer(ISender s, ICorrelationContext c, ILogger<ReservationActivatedConsumer> l)
    : CustomerNotificationConsumer<ReservationActivated>(s, c, l)
{
    protected override Guid CustomerOf(ReservationActivated m) => m.CustomerId;
    protected override NotificationContent ContentOf(ReservationActivated m) => NotificationTemplates.For(m);
}

public sealed class ReservationExpiredConsumer(ISender s, ICorrelationContext c, ILogger<ReservationExpiredConsumer> l)
    : CustomerNotificationConsumer<ReservationExpired>(s, c, l)
{
    protected override Guid CustomerOf(ReservationExpired m) => m.CustomerId;
    protected override NotificationContent ContentOf(ReservationExpired m) => NotificationTemplates.For(m);
}

public sealed class SaleConfirmedConsumer(ISender s, ICorrelationContext c, ILogger<SaleConfirmedConsumer> l) : CustomerNotificationConsumer<SaleConfirmed>(s, c, l)
{
    protected override Guid CustomerOf(SaleConfirmed m) => m.CustomerId;
    protected override NotificationContent ContentOf(SaleConfirmed m) => NotificationTemplates.For(m);
}

public sealed class MotorcycleDeliveredConsumer(ISender s, ICorrelationContext c, ILogger<MotorcycleDeliveredConsumer> l)
    : CustomerNotificationConsumer<MotorcycleDelivered>(s, c, l)
{
    protected override Guid CustomerOf(MotorcycleDelivered m) => m.CustomerId;
    protected override NotificationContent ContentOf(MotorcycleDelivered m) => NotificationTemplates.For(m);
}

public sealed class SaleCancelledConsumer(ISender s, ICorrelationContext c, ILogger<SaleCancelledConsumer> l) : CustomerNotificationConsumer<SaleCancelled>(s, c, l)
{
    protected override Guid CustomerOf(SaleCancelled m) => m.CustomerId;
    protected override NotificationContent ContentOf(SaleCancelled m) => NotificationTemplates.For(m);
}

public sealed class ServiceOrderCreatedConsumer(ISender s, ICorrelationContext c, ILogger<ServiceOrderCreatedConsumer> l)
    : CustomerNotificationConsumer<ServiceOrderCreated>(s, c, l)
{
    protected override Guid CustomerOf(ServiceOrderCreated m) => m.OwnerId;
    protected override NotificationContent ContentOf(ServiceOrderCreated m) => NotificationTemplates.For(m);
}

public sealed class ServiceOrderStatusChangedConsumer(ISender s, ICorrelationContext c, ILogger<ServiceOrderStatusChangedConsumer> l)
    : CustomerNotificationConsumer<ServiceOrderStatusChanged>(s, c, l)
{
    protected override Guid CustomerOf(ServiceOrderStatusChanged m) => m.OwnerId;
    protected override NotificationContent? ContentOf(ServiceOrderStatusChanged m) => NotificationTemplates.For(m);
}

public sealed class ServiceCompletedConsumer(ISender s, ICorrelationContext c, ILogger<ServiceCompletedConsumer> l)
    : CustomerNotificationConsumer<ServiceCompleted>(s, c, l)
{
    protected override Guid CustomerOf(ServiceCompleted m) => m.OwnerId;
    protected override NotificationContent ContentOf(ServiceCompleted m) => NotificationTemplates.For(m);
}

public sealed class ServiceOrderDeliveredConsumer(ISender s, ICorrelationContext c, ILogger<ServiceOrderDeliveredConsumer> l)
    : CustomerNotificationConsumer<ServiceOrderDelivered>(s, c, l)
{
    protected override Guid CustomerOf(ServiceOrderDelivered m) => m.OwnerId;
    protected override NotificationContent ContentOf(ServiceOrderDelivered m) => NotificationTemplates.For(m);
}

public sealed class ServiceOrderCancelledConsumer(ISender s, ICorrelationContext c, ILogger<ServiceOrderCancelledConsumer> l)
    : CustomerNotificationConsumer<ServiceOrderCancelled>(s, c, l)
{
    protected override Guid CustomerOf(ServiceOrderCancelled m) => m.OwnerId;
    protected override NotificationContent ContentOf(ServiceOrderCancelled m) => NotificationTemplates.For(m);
}

public sealed class TechnicianAssignedConsumer(ISender sender, ICorrelationContext correlation, ILogger<TechnicianAssignedConsumer> logger)
    : MotoFlowConsumer<TechnicianAssigned>(correlation, logger)
{
    protected override Task HandleAsync(TechnicianAssigned m, CancellationToken cancellationToken) =>
        sender.Send(new NotifyStaffCommand(m.TechnicianId, null, NotificationTemplates.For(m), nameof(TechnicianAssigned), m.EventId), cancellationToken);
}

public sealed class PartReservationPendingConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartReservationPendingConsumer> logger)
    : MotoFlowConsumer<PartReservationPending>(correlation, logger)
{
    protected override Task HandleAsync(PartReservationPending m, CancellationToken cancellationToken) =>
        sender.Send(
            new NotifyStaffCommand(null, Roles.WorkshopManager, NotificationTemplates.For(m), nameof(PartReservationPending), m.EventId),
            cancellationToken);
}

public sealed class LowStockDetectedConsumer(ISender sender, ICorrelationContext correlation, ILogger<LowStockDetectedConsumer> logger)
    : MotoFlowConsumer<LowStockDetected>(correlation, logger)
{
    protected override async Task HandleAsync(LowStockDetected m, CancellationToken cancellationToken)
    {
        foreach (var role in new[] { Roles.Admin, Roles.WorkshopManager })
        {
            await sender.Send(new NotifyStaffCommand(null, role, NotificationTemplates.For(m), nameof(LowStockDetected), m.EventId), cancellationToken);
        }
    }
}

public static class DependencyInjection
{
    public static IServiceCollection AddNotificationServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddApplicationLayer(typeof(NotifyCustomerCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<NotificationDbContext>(configuration);
        services.AddMotoFlowMessaging<NotificationDbContext>(configuration, "notification", bus =>
        {
            bus.AddConsumer<ProspectRegisteredConsumer>();
            bus.AddConsumer<CustomerRegisteredConsumer>();
            bus.AddConsumer<CustomerContactUpdatedConsumer>();
            bus.AddConsumer<QuotationSentConsumer>();
            bus.AddConsumer<ReservationActivatedConsumer>();
            bus.AddConsumer<ReservationExpiredConsumer>();
            bus.AddConsumer<SaleConfirmedConsumer>();
            bus.AddConsumer<MotorcycleDeliveredConsumer>();
            bus.AddConsumer<SaleCancelledConsumer>();
            bus.AddConsumer<ServiceOrderCreatedConsumer>();
            bus.AddConsumer<ServiceOrderStatusChangedConsumer>();
            bus.AddConsumer<ServiceCompletedConsumer>();
            bus.AddConsumer<ServiceOrderDeliveredConsumer>();
            bus.AddConsumer<ServiceOrderCancelledConsumer>();
            bus.AddConsumer<TechnicianAssignedConsumer>();
            bus.AddConsumer<PartReservationPendingConsumer>();
            bus.AddConsumer<LowStockDetectedConsumer>();
        });

        services.AddScoped<IContactRepository, ContactRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddHostedService<EmailDispatchWorker>();
        return services;
    }
}
