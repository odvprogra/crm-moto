using MediatR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts.Identity;
using MotoFlow.Contracts.Inventory;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Workshop.Application;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Infrastructure;

public sealed class OwnerAssignedConsumer(ISender sender, ICorrelationContext correlation, ILogger<OwnerAssignedConsumer> logger)
    : MotoFlowConsumer<OwnerAssigned>(correlation, logger)
{
    protected override Task HandleAsync(OwnerAssigned m, CancellationToken cancellationToken) =>
        sender.Send(new UpsertMotorcycleRefCommand(
            m.UnitId, m.Vin, m.SerialNumber, m.Origin, m.Brand, m.Model, m.Year, m.Color, m.OwnerId, m.OwnerName), cancellationToken);
}

public sealed class UserRegisteredConsumer(ISender sender, ICorrelationContext correlation, ILogger<UserRegisteredConsumer> logger)
    : MotoFlowConsumer<UserRegistered>(correlation, logger)
{
    protected override Task HandleAsync(UserRegistered m, CancellationToken cancellationToken) =>
        sender.Send(new SyncTechnicianCommand(m.UserId, m.FullName, m.Roles), cancellationToken);
}

public sealed class UserRoleChangedConsumer(ISender sender, ICorrelationContext correlation, ILogger<UserRoleChangedConsumer> logger)
    : MotoFlowConsumer<UserRoleChanged>(correlation, logger)
{
    protected override Task HandleAsync(UserRoleChanged m, CancellationToken cancellationToken) =>
        sender.Send(new SyncTechnicianCommand(m.UserId, m.FullName, m.Roles), cancellationToken);
}

public sealed class UserDeactivatedConsumer(ISender sender, ICorrelationContext correlation, ILogger<UserDeactivatedConsumer> logger)
    : MotoFlowConsumer<UserDeactivated>(correlation, logger)
{
    protected override Task HandleAsync(UserDeactivated m, CancellationToken cancellationToken) =>
        sender.Send(new DeactivateTechnicianCommand(m.UserId), cancellationToken);
}

public sealed class PartReservedConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartReservedConsumer> logger)
    : MotoFlowConsumer<PartReserved>(correlation, logger)
{
    protected override Task HandleAsync(PartReserved m, CancellationToken cancellationToken) =>
        sender.Send(new ConfirmPartReservedCommand(
            new PartReservationUpdate(m.ServiceOrderId, m.PartUsageId, m.ReservationId, m.PartCode, m.PartName, m.UnitPrice)), cancellationToken);
}

public sealed class PartReservationPendingConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartReservationPendingConsumer> logger)
    : MotoFlowConsumer<PartReservationPending>(correlation, logger)
{
    protected override Task HandleAsync(PartReservationPending m, CancellationToken cancellationToken) =>
        sender.Send(new MarkPartPendingCommand(
            new PartReservationUpdate(m.ServiceOrderId, m.PartUsageId, m.ReservationId, m.PartCode, m.PartName, m.UnitPrice)), cancellationToken);
}

public sealed class PartConsumedConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartConsumedConsumer> logger)
    : MotoFlowConsumer<PartConsumed>(correlation, logger)
{
    protected override Task HandleAsync(PartConsumed m, CancellationToken cancellationToken) =>
        sender.Send(new MarkPartConsumedCommand(m.ServiceOrderId, m.PartUsageId, m.Quantity), cancellationToken);
}

public sealed class PartReservationReleasedConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartReservationReleasedConsumer> logger)
    : MotoFlowConsumer<PartReservationReleased>(correlation, logger)
{
    protected override Task HandleAsync(PartReservationReleased m, CancellationToken cancellationToken) =>
        sender.Send(new MarkPartReleasedCommand(m.ServiceOrderId, m.PartUsageId), cancellationToken);
}

public static class DependencyInjection
{
    public static IServiceCollection AddWorkshopServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddApplicationLayer(typeof(CreateServiceOrderCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<WorkshopDbContext>(configuration);
        services.AddMotoFlowMessaging<WorkshopDbContext>(configuration, "workshop", bus =>
        {
            bus.AddConsumer<OwnerAssignedConsumer>();
            bus.AddConsumer<UserRegisteredConsumer>();
            bus.AddConsumer<UserRoleChangedConsumer>();
            bus.AddConsumer<UserDeactivatedConsumer>();
            bus.AddConsumer<PartReservedConsumer>();
            bus.AddConsumer<PartReservationPendingConsumer>();
            bus.AddConsumer<PartConsumedConsumer>();
            bus.AddConsumer<PartReservationReleasedConsumer>();
        });

        services.AddScoped<ServiceOrderRepository>();
        services.AddScoped<IServiceOrderRepository>(sp => sp.GetRequiredService<ServiceOrderRepository>());
        services.AddScoped<ITechnicianWorkload>(sp => sp.GetRequiredService<ServiceOrderRepository>());
        services.AddScoped<ITechnicianRepository, TechnicianRepository>();
        services.AddScoped<IMotorcycleRefRepository, MotorcycleRefRepository>();
        services.AddScoped<IMaintenanceRecordRepository, MaintenanceRecordRepository>();

        var maxOrders = configuration.GetValue("Workshop:MaxOrdersInProgressPerTechnician", 3);
        services.AddScoped(sp => new TechnicianWorkloadPolicy(sp.GetRequiredService<ITechnicianWorkload>(), maxOrders));
        return services;
    }
}
