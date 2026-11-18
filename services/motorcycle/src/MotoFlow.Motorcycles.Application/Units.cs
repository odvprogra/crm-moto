using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Contracts.Motorcycles;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Application;

public sealed record RegisterUnitCommand(Guid VersionId, string Vin, string Color, int Year, decimal? Price) : IRequest<Guid>;

public sealed class RegisterUnitValidator : AbstractValidator<RegisterUnitCommand>
{
    public RegisterUnitValidator()
    {
        RuleFor(c => c.VersionId).NotEmpty().WithMessage("Indica la versión.");
        RuleFor(c => c.Vin).NotEmpty().WithMessage("El VIN es obligatorio.");
        RuleFor(c => c.Color).NotEmpty().MaximumLength(40).WithMessage("El color es obligatorio (máximo 40 caracteres).");
        RuleFor(c => c.Price).GreaterThanOrEqualTo(0).When(c => c.Price is not null).WithMessage("El precio no puede ser negativo.");
    }
}

public sealed class RegisterUnitHandler(
    IModelRepository models,
    IBrandRepository brands,
    IUnitRepository units,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<RegisterUnitCommand, Guid>
{
    public async Task<Guid> Handle(RegisterUnitCommand command, CancellationToken cancellationToken)
    {
        var model = await models.FindByVersionAsync(command.VersionId, cancellationToken) ?? throw CatalogErrors.VersionNotFound();
        var brand = await brands.GetAsync(model.BrandId, cancellationToken) ?? throw CatalogErrors.BrandNotFound();
        var version = model.GetVersion(command.VersionId);
        var vin = Vin.Create(command.Vin);

        if (await units.VinExistsAsync(vin, cancellationToken))
        {
            throw new ConflictException("motorcycle.vin_taken", "Ya existe una moto registrada con ese VIN.");
        }

        var snapshot = new VersionSnapshot(version.Id, brand.Name, model.Name, version.Name, version.BasePrice);
        var unit = MotorcycleUnit.RegisterDealerUnit(snapshot, vin, command.Color, command.Year, command.Price, clock.GetUtcNow().UtcDateTime);
        units.Add(unit);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return unit.Id;
    }
}

public sealed record RegisterExternalMotorcycleCommand(
    string? Vin,
    string? SerialNumber,
    string Brand,
    string Model,
    int Year,
    string Color,
    Guid OwnerId,
    string OwnerName) : IRequest<Guid>;

public sealed class RegisterExternalMotorcycleValidator : AbstractValidator<RegisterExternalMotorcycleCommand>
{
    public RegisterExternalMotorcycleValidator()
    {
        RuleFor(c => c.Brand).NotEmpty().MaximumLength(60).WithMessage("La marca es obligatoria.");
        RuleFor(c => c.Model).NotEmpty().MaximumLength(80).WithMessage("El modelo es obligatorio.");
        RuleFor(c => c.Color).NotEmpty().MaximumLength(40).WithMessage("El color es obligatorio.");
        RuleFor(c => c.OwnerId).NotEmpty().WithMessage("Indica el propietario.");
        RuleFor(c => c.OwnerName).NotEmpty().MaximumLength(120).WithMessage("El nombre del propietario es obligatorio.");
    }
}

public sealed class RegisterExternalMotorcycleHandler(IUnitRepository units, IUnitOfWork unitOfWork, TimeProvider clock)
    : IRequestHandler<RegisterExternalMotorcycleCommand, Guid>
{
    public async Task<Guid> Handle(RegisterExternalMotorcycleCommand command, CancellationToken cancellationToken)
    {
        var vin = string.IsNullOrWhiteSpace(command.Vin) ? null : Vin.Create(command.Vin);
        var serial = string.IsNullOrWhiteSpace(command.SerialNumber) ? null : SerialNumber.Create(command.SerialNumber);

        if (vin is not null && await units.VinExistsAsync(vin, cancellationToken))
        {
            throw new ConflictException("motorcycle.vin_taken", "Ya existe una moto registrada con ese VIN.");
        }

        if (serial is not null && await units.SerialNumberExistsAsync(serial, cancellationToken))
        {
            throw new ConflictException("motorcycle.serial_number_taken", "Ya existe una moto registrada con ese número de serie.");
        }

        var unit = MotorcycleUnit.RegisterExternal(
            vin, serial, command.Brand, command.Model, command.Year, command.Color, command.OwnerId, command.OwnerName,
            clock.GetUtcNow().UtcDateTime);
        units.Add(unit);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return unit.Id;
    }
}

public sealed record RequestUnitReservationCommand(Guid UnitId, Guid ReservationId, Guid CustomerId) : IRequest;

public sealed class RequestUnitReservationHandler(IUnitRepository units, IMessageBus bus, IUnitOfWork unitOfWork, TimeProvider clock)
    : IRequestHandler<RequestUnitReservationCommand>
{
    public async Task Handle(RequestUnitReservationCommand command, CancellationToken cancellationToken)
    {
        var unit = await units.GetAsync(command.UnitId, cancellationToken);
        if (unit is null)
        {
            await bus.PublishAsync(
                new MotorcycleReservationRejected(command.UnitId, command.ReservationId, "La unidad no existe."),
                cancellationToken);
        }
        else
        {
            unit.RequestReservation(command.ReservationId, command.CustomerId, clock.GetUtcNow().UtcDateTime);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ReleaseUnitCommand(Guid UnitId, Guid? ReservationId, Guid? SaleId) : IRequest;

public sealed class ReleaseUnitHandler(IUnitRepository units, IUnitOfWork unitOfWork, TimeProvider clock) : IRequestHandler<ReleaseUnitCommand>
{
    public async Task Handle(ReleaseUnitCommand command, CancellationToken cancellationToken)
    {
        var unit = await units.GetAsync(command.UnitId, cancellationToken) ?? throw UnitErrors.NotFound();
        unit.Release(command.ReservationId, command.SaleId, clock.GetUtcNow().UtcDateTime);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record MarkUnitAsSoldCommand(Guid UnitId, Guid ReservationId, Guid SaleId) : IRequest;

public sealed class MarkUnitAsSoldHandler(IUnitRepository units, IUnitOfWork unitOfWork, TimeProvider clock) : IRequestHandler<MarkUnitAsSoldCommand>
{
    public async Task Handle(MarkUnitAsSoldCommand command, CancellationToken cancellationToken)
    {
        var unit = await units.GetAsync(command.UnitId, cancellationToken) ?? throw UnitErrors.NotFound();
        unit.MarkAsSold(command.ReservationId, command.SaleId, clock.GetUtcNow().UtcDateTime);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record DeliverUnitCommand(Guid UnitId, Guid SaleId, Guid CustomerId, string CustomerName) : IRequest;

public sealed class DeliverUnitHandler(IUnitRepository units, IUnitOfWork unitOfWork, TimeProvider clock) : IRequestHandler<DeliverUnitCommand>
{
    public async Task Handle(DeliverUnitCommand command, CancellationToken cancellationToken)
    {
        var unit = await units.GetAsync(command.UnitId, cancellationToken) ?? throw UnitErrors.NotFound();
        unit.Deliver(command.SaleId, command.CustomerId, command.CustomerName, clock.GetUtcNow().UtcDateTime);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record UnitFilter(string? Status, string? Origin, Guid? VersionId, Guid? OwnerId, string? Search);

public sealed record ListUnitsQuery(PageRequest Page, UnitFilter Filter) : IRequest<PagedList<UnitDto>>;

public sealed record GetUnitQuery(Guid UnitId) : IRequest<UnitDto?>;

public sealed record GetUnitByIdentifierQuery(string Identifier) : IRequest<UnitDto?>;

public sealed record GetAvailabilityQuery : IRequest<IReadOnlyList<AvailabilityDto>>;

public static class UnitErrors
{
    public static NotFoundException NotFound() => new("motorcycle.not_found", "La moto no existe.");
}
