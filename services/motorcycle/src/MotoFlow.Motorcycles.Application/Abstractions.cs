using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Application;

public interface IBrandRepository
{
    Task<Brand?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> NameExistsAsync(string name, CancellationToken cancellationToken);
    void Add(Brand brand);
}

public interface IModelRepository
{
    Task<MotorcycleModel?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<MotorcycleModel?> FindByVersionAsync(Guid versionId, CancellationToken cancellationToken);
    Task<bool> NameExistsAsync(Guid brandId, string name, CancellationToken cancellationToken);
    void Add(MotorcycleModel model);
}

public interface IUnitRepository
{
    Task<MotorcycleUnit?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> VinExistsAsync(Vin vin, CancellationToken cancellationToken);
    Task<bool> SerialNumberExistsAsync(SerialNumber serialNumber, CancellationToken cancellationToken);
    void Add(MotorcycleUnit unit);
}

public sealed record BrandDto(Guid Id, string Name, int ModelCount);

public sealed record VersionDto(Guid Id, string Name, int EngineCc, decimal BasePrice, int AvailableUnits, TechnicalSpecsDto Specs);

public sealed record ModelDto(Guid Id, Guid BrandId, string BrandName, string Name, string? Category, IReadOnlyList<VersionDto> Versions);

public sealed record UnitDto(
    Guid Id,
    string Origin,
    Guid? VersionId,
    string? Vin,
    string? SerialNumber,
    string Identifier,
    string Brand,
    string Model,
    string? VersionName,
    string Description,
    string Color,
    int Year,
    decimal? Price,
    string Status,
    Guid? OwnerId,
    string? OwnerName,
    Guid? ReservationId,
    Guid? SaleId,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record AvailabilityDto(Guid VersionId, string Brand, string Model, string Version, decimal BasePrice, int Available);
