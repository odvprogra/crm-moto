using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Application;

public sealed record TechnicalSpecsDto(
    string? EngineType,
    decimal? PowerHp,
    decimal? TorqueNm,
    string? Transmission,
    string? FuelSystem,
    string? Cooling,
    string? StartSystem,
    string? FrontBrake,
    string? RearBrake,
    string? Tires,
    decimal? FuelCapacityLiters,
    decimal? WeightKg,
    int? SeatHeightMm,
    int? TopSpeedKmh,
    string? Highlights)
{
    public bool HasNoData() =>
        EngineType is null && PowerHp is null && TorqueNm is null && Transmission is null && FuelSystem is null && Cooling is null
        && StartSystem is null && FrontBrake is null && RearBrake is null && Tires is null && FuelCapacityLiters is null
        && WeightKg is null && SeatHeightMm is null && TopSpeedKmh is null && Highlights is null;

    public TechnicalSpecs ToDomain() => TechnicalSpecs.Create(
        EngineType, PowerHp, TorqueNm, Transmission, FuelSystem, Cooling, StartSystem, FrontBrake, RearBrake, Tires,
        FuelCapacityLiters, WeightKg, SeatHeightMm, TopSpeedKmh, Highlights);
}

public sealed record DatasheetDto(
    Guid VersionId,
    string Brand,
    string Model,
    string? Category,
    string Version,
    int EngineCc,
    decimal Price,
    Guid? UnitId,
    string? Vin,
    string? Color,
    int? Year,
    string? Status,
    TechnicalSpecsDto Specs,
    DateTime GeneratedAt)
{
    public string Title => $"{Brand} {Model} {Version}";
}

public interface IDatasheetRenderer
{
    byte[] Render(DatasheetDto datasheet);
}

public sealed record UpdateVersionSpecsCommand(Guid ModelId, Guid VersionId, TechnicalSpecsDto Specs) : IRequest;

public sealed class UpdateVersionSpecsValidator : AbstractValidator<UpdateVersionSpecsCommand>
{
    public UpdateVersionSpecsValidator()
    {
        RuleFor(c => c.Specs).NotNull().WithMessage("Envía la ficha técnica.");
        RuleFor(c => c.Specs.EngineType).MaximumLength(80).WithMessage("El tipo de motor admite hasta 80 caracteres.");
        RuleFor(c => c.Specs.Transmission).MaximumLength(60).WithMessage("La transmisión admite hasta 60 caracteres.");
        RuleFor(c => c.Specs.FuelSystem).MaximumLength(60).WithMessage("La alimentación admite hasta 60 caracteres.");
        RuleFor(c => c.Specs.Cooling).MaximumLength(40).WithMessage("La refrigeración admite hasta 40 caracteres.");
        RuleFor(c => c.Specs.StartSystem).MaximumLength(40).WithMessage("El arranque admite hasta 40 caracteres.");
        RuleFor(c => c.Specs.FrontBrake).MaximumLength(80).WithMessage("El freno delantero admite hasta 80 caracteres.");
        RuleFor(c => c.Specs.RearBrake).MaximumLength(80).WithMessage("El freno trasero admite hasta 80 caracteres.");
        RuleFor(c => c.Specs.Tires).MaximumLength(80).WithMessage("Los neumáticos admiten hasta 80 caracteres.");
        RuleFor(c => c.Specs.Highlights).MaximumLength(1000).WithMessage("El equipamiento destacado admite hasta 1000 caracteres.");
    }
}

public sealed class UpdateVersionSpecsHandler(IModelRepository models, IUnitOfWork unitOfWork) : IRequestHandler<UpdateVersionSpecsCommand>
{
    public async Task Handle(UpdateVersionSpecsCommand command, CancellationToken cancellationToken)
    {
        var model = await models.GetAsync(command.ModelId, cancellationToken) ?? throw CatalogErrors.ModelNotFound();
        model.UpdateVersionSpecs(command.VersionId, command.Specs.ToDomain());
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record GetUnitDatasheetQuery(Guid UnitId) : IRequest<DatasheetDto?>;

public sealed record GetVersionDatasheetQuery(Guid ModelId, Guid VersionId) : IRequest<DatasheetDto?>;

public static class DatasheetErrors
{
    public static NotFoundException NotAvailable() =>
        new("motorcycle.datasheet_unavailable", "Esta moto no tiene ficha técnica: es externa o su versión no existe en el catálogo.");
}
