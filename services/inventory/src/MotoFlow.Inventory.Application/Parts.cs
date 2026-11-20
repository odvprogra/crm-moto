using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts;
using MotoFlow.Contracts.Inventory;
using MotoFlow.Inventory.Domain;

namespace MotoFlow.Inventory.Application;

public interface IPartRepository
{
    Task<Part?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<Part>> ListWithOpenReservationsForOrderAsync(Guid serviceOrderId, CancellationToken cancellationToken);
    Task<bool> CodeExistsAsync(PartCode code, CancellationToken cancellationToken);
    void Add(Part part);
}

public sealed record PartDto(
    Guid Id,
    string Code,
    string Name,
    decimal UnitPrice,
    int Stock,
    int Reserved,
    int Available,
    int MinimumStock,
    bool IsLowStock,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record StockReservationDto(Guid Id, Guid ServiceOrderId, Guid PartUsageId, int Quantity, int QuantityConsumed, string Status, DateTime CreatedAt);

public sealed record StockMovementDto(Guid Id, string Type, int Quantity, string Reference, DateTime CreatedAt);

public sealed record PartDetailDto(PartDto Part, IReadOnlyList<StockReservationDto> OpenReservations, IReadOnlyList<StockMovementDto> RecentMovements);

public sealed record RegisterPartCommand(string Code, string Name, decimal UnitPrice, int MinimumStock, int InitialStock) : IRequest<Guid>;

public sealed class RegisterPartValidator : AbstractValidator<RegisterPartCommand>
{
    public RegisterPartValidator()
    {
        RuleFor(c => c.Code).NotEmpty().WithMessage("El código es obligatorio.");
        RuleFor(c => c.Name).NotEmpty().MaximumLength(120).WithMessage("El nombre es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.UnitPrice).GreaterThanOrEqualTo(0).WithMessage("El precio no puede ser negativo.");
        RuleFor(c => c.MinimumStock).GreaterThanOrEqualTo(0).WithMessage("El stock mínimo no puede ser negativo.");
        RuleFor(c => c.InitialStock).GreaterThanOrEqualTo(0).WithMessage("El stock inicial no puede ser negativo.");
    }
}

public sealed record UpdatePartCommand(Guid PartId, string Name, decimal UnitPrice, int MinimumStock) : IRequest;

public sealed class UpdatePartValidator : AbstractValidator<UpdatePartCommand>
{
    public UpdatePartValidator()
    {
        RuleFor(c => c.Name).NotEmpty().MaximumLength(120).WithMessage("El nombre es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.UnitPrice).GreaterThanOrEqualTo(0).WithMessage("El precio no puede ser negativo.");
        RuleFor(c => c.MinimumStock).GreaterThanOrEqualTo(0).WithMessage("El stock mínimo no puede ser negativo.");
    }
}

public sealed record ReplenishStockCommand(Guid PartId, int Quantity, string? Reference) : IRequest;

public sealed class ReplenishStockValidator : AbstractValidator<ReplenishStockCommand>
{
    public ReplenishStockValidator() => RuleFor(c => c.Quantity).GreaterThan(0).WithMessage("La cantidad debe ser mayor a cero.");
}

public sealed record ReservePartCommand(Guid ServiceOrderId, Guid PartUsageId, Guid PartId, int Quantity) : IRequest;

public sealed record ConsumeOrderPartsCommand(Guid ServiceOrderId, IReadOnlyDictionary<Guid, int> QuantitiesUsed) : IRequest;

public sealed record ReleaseOrderReservationsCommand(Guid ServiceOrderId) : IRequest;

public sealed class PartHandlers(IPartRepository parts, IUnitOfWork unitOfWork, TimeProvider clock) :
    IRequestHandler<RegisterPartCommand, Guid>,
    IRequestHandler<UpdatePartCommand>,
    IRequestHandler<ReplenishStockCommand>,
    IRequestHandler<ReservePartCommand>,
    IRequestHandler<ConsumeOrderPartsCommand>,
    IRequestHandler<ReleaseOrderReservationsCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<Guid> Handle(RegisterPartCommand command, CancellationToken cancellationToken)
    {
        var code = PartCode.Create(command.Code);
        if (await parts.CodeExistsAsync(code, cancellationToken))
        {
            throw new ConflictException("part.code_taken", "Ya existe un repuesto con ese código.");
        }

        var part = Part.Register(code, command.Name, command.UnitPrice, command.MinimumStock, command.InitialStock, Now);
        parts.Add(part);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return part.Id;
    }

    public Task Handle(UpdatePartCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.PartId, part => part.Update(command.Name, command.UnitPrice, command.MinimumStock, Now), cancellationToken);

    public Task Handle(ReplenishStockCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.PartId, part => part.Replenish(command.Quantity, command.Reference, Now), cancellationToken);

    public Task Handle(ReservePartCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.PartId, part => part.Reserve(command.ServiceOrderId, command.PartUsageId, command.Quantity, Now), cancellationToken);

    public async Task Handle(ConsumeOrderPartsCommand command, CancellationToken cancellationToken)
    {
        foreach (var part in await parts.ListWithOpenReservationsForOrderAsync(command.ServiceOrderId, cancellationToken))
        {
            part.ConsumeForOrder(command.ServiceOrderId, command.QuantitiesUsed, Now);
        }
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(ReleaseOrderReservationsCommand command, CancellationToken cancellationToken)
    {
        foreach (var part in await parts.ListWithOpenReservationsForOrderAsync(command.ServiceOrderId, cancellationToken))
        {
            part.ReleaseForOrder(command.ServiceOrderId, Now);
        }
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task ChangeAsync(Guid partId, Action<Part> change, CancellationToken cancellationToken)
    {
        var part = await parts.GetAsync(partId, cancellationToken) ?? throw PartErrors.NotFound();
        change(part);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ListPartsQuery(PageRequest Page, string? Search, bool LowStockOnly) : IRequest<PagedList<PartDto>>;

public sealed record GetPartQuery(Guid PartId) : IRequest<PartDetailDto?>;

public static class PartErrors
{
    public static NotFoundException NotFound() => new("part.not_found", "El repuesto no existe.");
}

public sealed class InventoryIntegrationEvents(IMessageBus bus) : DomainEventHandler<IDomainEvent>
{
    protected override Task OnHandleAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        IntegrationEvent? integrationEvent = domainEvent switch
        {
            PartReservedDomainEvent e => new PartReserved(
                e.ServiceOrderId, e.PartUsageId, e.ReservationId, e.PartId, e.PartCode, e.PartName, e.Quantity, e.UnitPrice),
            PartReservationPendingDomainEvent e => new PartReservationPending(
                e.ServiceOrderId, e.PartUsageId, e.ReservationId, e.PartId, e.PartCode, e.PartName, e.Quantity, e.Available, e.UnitPrice),
            PartConsumedDomainEvent e => new PartConsumed(e.ServiceOrderId, e.PartUsageId, e.ReservationId, e.PartId, e.Quantity),
            PartReservationReleasedDomainEvent e => new PartReservationReleased(e.ServiceOrderId, e.PartUsageId, e.ReservationId, e.PartId, e.Quantity),
            LowStockDetectedDomainEvent e => new LowStockDetected(e.PartId, e.PartCode, e.PartName, e.Available, e.MinimumStock),
            _ => null,
        };

        return integrationEvent is null ? Task.CompletedTask : bus.PublishAsync(integrationEvent, cancellationToken);
    }
}
