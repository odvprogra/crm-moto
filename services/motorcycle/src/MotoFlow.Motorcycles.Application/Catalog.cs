using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Application;

public sealed record RegisterBrandCommand(string Name) : IRequest<Guid>;

public sealed class RegisterBrandValidator : AbstractValidator<RegisterBrandCommand>
{
    public RegisterBrandValidator() =>
        RuleFor(c => c.Name).NotEmpty().MaximumLength(60).WithMessage("El nombre de la marca es obligatorio (máximo 60 caracteres).");
}

public sealed class RegisterBrandHandler(IBrandRepository brands, IUnitOfWork unitOfWork, TimeProvider clock)
    : IRequestHandler<RegisterBrandCommand, Guid>
{
    public async Task<Guid> Handle(RegisterBrandCommand command, CancellationToken cancellationToken)
    {
        if (await brands.NameExistsAsync(command.Name.Trim(), cancellationToken))
        {
            throw new ConflictException("brand.name_taken", "Ya existe una marca con ese nombre.");
        }

        var brand = Brand.Create(command.Name, clock.GetUtcNow().UtcDateTime);
        brands.Add(brand);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return brand.Id;
    }
}

public sealed record RegisterModelCommand(Guid BrandId, string Name, string? Category) : IRequest<Guid>;

public sealed class RegisterModelValidator : AbstractValidator<RegisterModelCommand>
{
    public RegisterModelValidator()
    {
        RuleFor(c => c.BrandId).NotEmpty().WithMessage("Indica la marca.");
        RuleFor(c => c.Name).NotEmpty().MaximumLength(80).WithMessage("El nombre del modelo es obligatorio (máximo 80 caracteres).");
        RuleFor(c => c.Category).MaximumLength(40).WithMessage("La categoría admite hasta 40 caracteres.");
    }
}

public sealed class RegisterModelHandler(IBrandRepository brands, IModelRepository models, IUnitOfWork unitOfWork, TimeProvider clock)
    : IRequestHandler<RegisterModelCommand, Guid>
{
    public async Task<Guid> Handle(RegisterModelCommand command, CancellationToken cancellationToken)
    {
        _ = await brands.GetAsync(command.BrandId, cancellationToken) ?? throw CatalogErrors.BrandNotFound();
        if (await models.NameExistsAsync(command.BrandId, command.Name.Trim(), cancellationToken))
        {
            throw new ConflictException("model.name_taken", "La marca ya tiene un modelo con ese nombre.");
        }

        var model = MotorcycleModel.Create(command.BrandId, command.Name, command.Category, clock.GetUtcNow().UtcDateTime);
        models.Add(model);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return model.Id;
    }
}

public sealed record AddVersionCommand(Guid ModelId, string Name, int EngineCc, decimal BasePrice) : IRequest<Guid>;

public sealed class AddVersionValidator : AbstractValidator<AddVersionCommand>
{
    public AddVersionValidator()
    {
        RuleFor(c => c.Name).NotEmpty().MaximumLength(60).WithMessage("El nombre de la versión es obligatorio (máximo 60 caracteres).");
        RuleFor(c => c.EngineCc).GreaterThan(0).WithMessage("La cilindrada debe ser mayor a cero.");
        RuleFor(c => c.BasePrice).GreaterThanOrEqualTo(0).WithMessage("El precio base no puede ser negativo.");
    }
}

public sealed class AddVersionHandler(IModelRepository models, IUnitOfWork unitOfWork) : IRequestHandler<AddVersionCommand, Guid>
{
    public async Task<Guid> Handle(AddVersionCommand command, CancellationToken cancellationToken)
    {
        var model = await models.GetAsync(command.ModelId, cancellationToken) ?? throw CatalogErrors.ModelNotFound();
        var version = model.AddVersion(command.Name, command.EngineCc, command.BasePrice);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return version.Id;
    }
}

public sealed record ListBrandsQuery : IRequest<IReadOnlyList<BrandDto>>;

public sealed record ListModelsQuery(Guid? BrandId) : IRequest<IReadOnlyList<ModelDto>>;

public sealed record GetModelQuery(Guid ModelId) : IRequest<ModelDto?>;

public static class CatalogErrors
{
    public static NotFoundException BrandNotFound() => new("brand.not_found", "La marca no existe.");

    public static NotFoundException ModelNotFound() => new("model.not_found", "El modelo no existe.");

    public static NotFoundException VersionNotFound() => new("version.not_found", "La versión no existe.");
}
