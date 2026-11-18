using MediatR;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Sales.Application;

namespace MotoFlow.Sales.Infrastructure;

public sealed class MotorcycleReservedConsumer(ISender sender, ICorrelationContext correlation, ILogger<MotorcycleReservedConsumer> logger)
    : MotoFlowConsumer<MotorcycleReserved>(correlation, logger)
{
    protected override Task HandleAsync(MotorcycleReserved message, CancellationToken cancellationToken) =>
        sender.Send(new ActivateReservationCommand(message.ReservationId), cancellationToken);
}

public sealed class MotorcycleReservationRejectedConsumer(
    ISender sender, ICorrelationContext correlation, ILogger<MotorcycleReservationRejectedConsumer> logger)
    : MotoFlowConsumer<MotorcycleReservationRejected>(correlation, logger)
{
    protected override Task HandleAsync(MotorcycleReservationRejected message, CancellationToken cancellationToken) =>
        sender.Send(new RejectReservationCommand(message.ReservationId, message.Reason), cancellationToken);
}

public sealed class MotorcycleSoldConsumer(ISender sender, ICorrelationContext correlation, ILogger<MotorcycleSoldConsumer> logger)
    : MotoFlowConsumer<MotorcycleSold>(correlation, logger)
{
    protected override Task HandleAsync(MotorcycleSold message, CancellationToken cancellationToken) =>
        sender.Send(new RegisterUnitSoldCommand(message.SaleId), cancellationToken);
}

public sealed class MotorcycleReleasedConsumer(ISender sender, ICorrelationContext correlation, ILogger<MotorcycleReleasedConsumer> logger)
    : MotoFlowConsumer<MotorcycleReleased>(correlation, logger)
{
    protected override Task HandleAsync(MotorcycleReleased message, CancellationToken cancellationToken) =>
        sender.Send(new RecordUnitReleasedCommand(message.ReservationId, message.SaleId), cancellationToken);
}

public sealed class OwnerAssignedConsumer(ISender sender, ICorrelationContext correlation, ILogger<OwnerAssignedConsumer> logger)
    : MotoFlowConsumer<OwnerAssigned>(correlation, logger)
{
    protected override Task HandleAsync(OwnerAssigned message, CancellationToken cancellationToken) =>
        message.SaleId is { } saleId
            ? sender.Send(new RecordOwnerAssignedCommand(saleId), cancellationToken)
            : Task.CompletedTask;
}
