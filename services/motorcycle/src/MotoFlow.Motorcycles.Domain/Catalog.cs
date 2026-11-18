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
    }

    public Guid ModelId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public int EngineCc { get; private set; }
    public decimal BasePrice { get; private set; }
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

    public MotorcycleVersion GetVersion(Guid versionId) =>
        _versions.FirstOrDefault(v => v.Id == versionId)
        ?? throw new DomainException("version.not_found", "La versión no pertenece a este modelo.");
}
