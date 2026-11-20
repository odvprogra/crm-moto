using Dapper;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Motorcycles.Application;

namespace MotoFlow.Motorcycles.Infrastructure;

internal sealed class UnitRow
{
    public Guid Id { get; init; }
    public string Origin { get; init; } = string.Empty;
    public Guid? VersionId { get; init; }
    public string? Vin { get; init; }
    public string? SerialNumber { get; init; }
    public string Brand { get; init; } = string.Empty;
    public string Model { get; init; } = string.Empty;
    public string? VersionName { get; init; }
    public string Color { get; init; } = string.Empty;
    public int Year { get; init; }
    public decimal? Price { get; init; }
    public string Status { get; init; } = string.Empty;
    public Guid? OwnerId { get; init; }
    public string? OwnerName { get; init; }
    public Guid? ReservationId { get; init; }
    public Guid? SaleId { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }

    public UnitDto ToDto() => new(
        Id, Origin, VersionId, Vin, SerialNumber, Vin ?? SerialNumber ?? string.Empty, Brand, Model, VersionName,
        string.Join(' ', new[] { Brand, Model, VersionName, Year.ToString() }.Where(part => !string.IsNullOrWhiteSpace(part))),
        Color, Year, Price, Status, OwnerId, OwnerName, ReservationId, SaleId, CreatedAt, UpdatedAt);
}

internal sealed class VersionRow
{
    public Guid Id { get; init; }
    public Guid ModelId { get; init; }
    public string Name { get; init; } = string.Empty;
    public int EngineCc { get; init; }
    public decimal BasePrice { get; init; }
    public int AvailableUnits { get; init; }
}

internal sealed class ModelRow
{
    public Guid Id { get; init; }
    public Guid BrandId { get; init; }
    public string BrandName { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string? Category { get; init; }
}

internal sealed class CatalogQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListBrandsQuery, IReadOnlyList<BrandDto>>,
    IRequestHandler<ListModelsQuery, IReadOnlyList<ModelDto>>,
    IRequestHandler<GetModelQuery, ModelDto?>,
    IRequestHandler<GetAvailabilityQuery, IReadOnlyList<AvailabilityDto>>
{
    public async Task<IReadOnlyList<BrandDto>> Handle(ListBrandsQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = await connection.QueryAsync<BrandDto>("""
            SELECT b.id, b.name, count(m.id)::int AS modelcount
            FROM brands b LEFT JOIN models m ON m.brand_id = b.id
            GROUP BY b.id, b.name
            ORDER BY b.name
            """);
        return rows.ToList();
    }

    public Task<IReadOnlyList<ModelDto>> Handle(ListModelsQuery query, CancellationToken cancellationToken) =>
        LoadModelsAsync("(@brandId::uuid IS NULL OR m.brand_id = @brandId)", new { brandId = query.BrandId, modelId = (Guid?)null }, cancellationToken);

    public async Task<ModelDto?> Handle(GetModelQuery query, CancellationToken cancellationToken)
    {
        var models = await LoadModelsAsync("m.id = @modelId", new { brandId = (Guid?)null, modelId = (Guid?)query.ModelId }, cancellationToken);
        return models.SingleOrDefault();
    }

    public async Task<IReadOnlyList<AvailabilityDto>> Handle(GetAvailabilityQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var rows = await connection.QueryAsync<AvailabilityDto>("""
            SELECT v.id AS versionid, b.name AS brand, m.name AS model, v.name AS version, v.base_price AS baseprice,
                   count(u.id) FILTER (WHERE u.status = 'available')::int AS available
            FROM versions v
            JOIN models m ON m.id = v.model_id
            JOIN brands b ON b.id = m.brand_id
            LEFT JOIN units u ON u.version_id = v.id
            GROUP BY v.id, b.name, m.name, v.name, v.base_price
            ORDER BY b.name, m.name, v.name
            """);
        return rows.ToList();
    }

    private async Task<IReadOnlyList<ModelDto>> LoadModelsAsync(string filter, object parameters, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var models = (await connection.QueryAsync<ModelRow>($"""
            SELECT m.id, m.brand_id, b.name AS brand_name, m.name, m.category
            FROM models m JOIN brands b ON b.id = m.brand_id
            WHERE {filter}
            ORDER BY b.name, m.name
            """, parameters)).ToList();

        var versions = (await connection.QueryAsync<VersionRow>("""
            SELECT v.id, v.model_id, v.name, v.engine_cc, v.base_price,
                   count(u.id) FILTER (WHERE u.status = 'available')::int AS available_units
            FROM versions v LEFT JOIN units u ON u.version_id = v.id
            WHERE v.model_id = ANY(@modelIds)
            GROUP BY v.id, v.model_id, v.name, v.engine_cc, v.base_price
            ORDER BY v.name
            """, new { modelIds = models.Select(m => m.Id).ToArray() })).ToList();

        return models
            .Select(m => new ModelDto(
                m.Id, m.BrandId, m.BrandName, m.Name, m.Category,
                versions.Where(v => v.ModelId == m.Id)
                    .Select(v => new VersionDto(v.Id, v.Name, v.EngineCc, v.BasePrice, v.AvailableUnits))
                    .ToList()))
            .ToList();
    }
}

internal sealed class UnitQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListUnitsQuery, PagedList<UnitDto>>,
    IRequestHandler<GetUnitQuery, UnitDto?>,
    IRequestHandler<GetUnitByIdentifierQuery, UnitDto?>
{
    private const string Columns = """
        id, origin, version_id, vin, serial_number, brand, model, version_name, color, year, price, status,
        owner_id, owner_name, reservation_id, sale_id, created_at, updated_at
        """;

    public async Task<PagedList<UnitDto>> Handle(ListUnitsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@status::text IS NULL OR status = @status)
              AND (@origin::text IS NULL OR origin = @origin)
              AND (@versionId::uuid IS NULL OR version_id = @versionId)
              AND (@ownerId::uuid IS NULL OR owner_id = @ownerId)
              AND (@search::text IS NULL OR vin ILIKE @search OR serial_number ILIKE @search
                   OR brand ILIKE @search OR model ILIKE @search OR owner_name ILIKE @search)
            """;
        var filterValues = query.Filter;
        var parameters = new
        {
            status = filterValues.Status,
            origin = filterValues.Origin,
            versionId = filterValues.VersionId,
            ownerId = filterValues.OwnerId,
            search = Sql.Like(filterValues.Search),
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM units {filter}", parameters);
        var rows = await connection.QueryAsync<UnitRow>(
            $"SELECT {Columns} FROM units {filter} ORDER BY brand, model, created_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<UnitDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<UnitDto?> Handle(GetUnitQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<UnitRow>($"SELECT {Columns} FROM units WHERE id = @id", new { id = query.UnitId });
        return row?.ToDto();
    }

    public async Task<UnitDto?> Handle(GetUnitByIdentifierQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<UnitRow>(
            $"SELECT {Columns} FROM units WHERE vin = @identifier OR serial_number = @identifier",
            new { identifier = query.Identifier.Trim().ToUpperInvariant() });
        return row?.ToDto();
    }
}
