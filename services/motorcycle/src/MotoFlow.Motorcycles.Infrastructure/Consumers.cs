using MediatR;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Motorcycles.Application;

namespace MotoFlow.Motorcycles.Infrastructure;

public sealed class ReserveUnitConsumer(ISender sender, ICorrelationContext correlation, ILogger<ReserveUnitConsumer> logger)
    : MotoFlowConsumer<ReserveUnit>(correlation, logger)
{
    protected override Task HandleAsync(ReserveUnit message, CancellationToken cancellationToken) =>
        sender.Send(new RequestUnitReservationCommand(message.UnitId, message.ReservationId, message.CustomerId), cancellationToken);
}

public sealed class ReleaseUnitConsumer(ISender sender, ICorrelationContext correlation, ILogger<ReleaseUnitConsumer> logger)
    : MotoFlowConsumer<ReleaseUnit>(correlation, logger)
{
    protected override Task HandleAsync(ReleaseUnit message, CancellationToken cancellationToken) =>
        sender.Send(new ReleaseUnitCommand(message.UnitId, message.ReservationId, message.SaleId), cancellationToken);
}

public sealed class MarkUnitAsSoldConsumer(ISender sender, ICorrelationContext correlation, ILogger<MarkUnitAsSoldConsumer> logger)
    : MotoFlowConsumer<MarkUnitAsSold>(correlation, logger)
{
    protected override Task HandleAsync(MarkUnitAsSold message, CancellationToken cancellationToken) =>
        sender.Send(new MarkUnitAsSoldCommand(message.UnitId, message.ReservationId, message.SaleId), cancellationToken);
}

public sealed class DeliverUnitConsumer(ISender sender, ICorrelationContext correlation, ILogger<DeliverUnitConsumer> logger)
    : MotoFlowConsumer<DeliverUnit>(correlation, logger)
{
    protected override Task HandleAsync(DeliverUnit message, CancellationToken cancellationToken) =>
        sender.Send(new DeliverUnitCommand(message.UnitId, message.SaleId, message.CustomerId, message.CustomerName), cancellationToken);
}
