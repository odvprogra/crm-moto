using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Motorcycles.Domain;

public sealed class Brand : AggregateRoot
{
    private Brand()
    {
    }

    public string Name { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }

    public static Brand Create(string name, DateTime now) => new()
    {
        Name = Guard.Required(name, "brand.name_required", "El nombre de la marca es obligatorio."),
        CreatedAt = now,
    };
}

public sealed record TechnicalSpecs(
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
    public static readonly TechnicalSpecs Empty = new(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);

    public bool IsEmpty => this == Empty;

    public static TechnicalSpecs Create(
        string? engineType,
        decimal? powerHp,
        decimal? torqueNm,
        string? transmission,
        string? fuelSystem,
        string? cooling,
        string? startSystem,
        string? frontBrake,
        string? rearBrake,
        string? tires,
        decimal? fuelCapacityLiters,
        decimal? weightKg,
        int? seatHeightMm,
        int? topSpeedKmh,
        string? highlights) => new(
            Guard.Optional(engineType),
            Measure(powerHp),
            Measure(torqueNm),
            Guard.Optional(transmission),
            Guard.Optional(fuelSystem),
            Guard.Optional(cooling),
            Guard.Optional(startSystem),
            Guard.Optional(frontBrake),
            Guard.Optional(rearBrake),
            Guard.Optional(tires),
            Measure(fuelCapacityLiters),
            Measure(weightKg),
            Measure(seatHeightMm),
            Measure(topSpeedKmh),
            Guard.Optional(highlights));

    private static decimal? Measure(decimal? value) => value switch
    {
        null => null,
        <= 0 => throw InvalidMeasure(),
        _ => decimal.Round(value.Value, 1),
    };

    private static int? Measure(int? value) => value is <= 0 ? throw InvalidMeasure() : value;

    private static DomainException InvalidMeasure() =>
        new("version.invalid_specs", "Las medidas de la ficha técnica deben ser mayores a cero.");
}

public sealed record VersionSpecsUpdatedDomainEvent(Guid ModelId, Guid VersionId) : DomainEvent;

public sealed class MotorcycleVersion : Entity
{
    private MotorcycleVersion()
    {
    }

    internal MotorcycleVersion(Guid modelId, string name, int engineCc, decimal basePrice)
    {
        ModelId = modelId;
        Name = name;
        EngineCc = engineCc;
        BasePrice = basePrice;
        Specs = TechnicalSpecs.Empty;
    }

    public Guid ModelId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public int EngineCc { get; private set; }
    public decimal BasePrice { get; private set; }
    public TechnicalSpecs Specs { get; private set; } = TechnicalSpecs.Empty;

    internal void UpdateSpecs(TechnicalSpecs specs) => Specs = specs;
}

public sealed class MotorcycleModel : AggregateRoot
{
    private readonly List<MotorcycleVersion> _versions = [];

    private MotorcycleModel()
    {
    }

    public Guid BrandId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Category { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public IReadOnlyCollection<MotorcycleVersion> Versions => _versions;

    public static MotorcycleModel Create(Guid brandId, string name, string? category, DateTime now) => new()
    {
        BrandId = brandId,
        Name = Guard.Required(name, "model.name_required", "El nombre del modelo es obligatorio."),
        Category = Guard.Optional(category),
        CreatedAt = now,
    };

    public MotorcycleVersion AddVersion(string name, int engineCc, decimal basePrice)
    {
        var versionName = Guard.Required(name, "version.name_required", "El nombre de la versión es obligatorio.");
        if (_versions.Any(v => string.Equals(v.Name, versionName, StringComparison.OrdinalIgnoreCase)))
        {
            throw new DomainException("version.name_taken", "El modelo ya tiene una versión con ese nombre.");
        }

        var version = new MotorcycleVersion(
            Id,
            versionName,
            Guard.Positive(engineCc, "version.invalid_engine", "La cilindrada debe ser mayor a cero."),
            Guard.NotNegative(basePrice, "version.invalid_price", "El precio base no puede ser negativo."));
        _versions.Add(version);
        return version;
    }

    public void UpdateVersionSpecs(Guid versionId, TechnicalSpecs specs)
    {
        var version = GetVersion(versionId);
        if (version.Specs == specs)
        {
            return;
        }

        version.UpdateSpecs(specs);
        Raise(new VersionSpecsUpdatedDomainEvent(Id, versionId));
    }

    public MotorcycleVersion GetVersion(Guid versionId) =>
        _versions.FirstOrDefault(v => v.Id == versionId)
        ?? throw new DomainException("version.not_found", "La versión no pertenece a este modelo.");
}
