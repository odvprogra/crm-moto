using Dapper;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Contracts.Workshop;
using MotoFlow.Inventory.Application;
using MotoFlow.Inventory.Domain;

namespace MotoFlow.Inventory.Infrastructure;

public sealed class InventoryDbContext(DbContextOptions<InventoryDbContext> options, IDomainEventDispatcher? dispatcher = null)
    : MotoFlowDbContext(options, dispatcher)
{
    public DbSet<Part> Parts => Set<Part>();
}

internal sealed class PartConfiguration : IEntityTypeConfiguration<Part>
{
    public void Configure(EntityTypeBuilder<Part> builder)
    {
        builder.ToTable("parts");
        builder.Ignore(p => p.Available);
        builder.Property(p => p.Code).HasMaxLength(30).HasConversion(c => c.Value, c => PartCode.Create(c));
        builder.HasIndex(p => p.Code).IsUnique();
        builder.Property(p => p.Name).HasMaxLength(120);
        builder.Property(p => p.UnitPrice).HasPrecision(12, 2);
        builder.Property(p => p.RowVersion).IsConcurrencyToken();
        builder.HasMany(p => p.Reservations).WithOne().HasForeignKey(r => r.PartId);
        builder.Navigation(p => p.Reservations).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasMany(p => p.Movements).WithOne().HasForeignKey(m => m.PartId);
        builder.Navigation(p => p.Movements).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

internal sealed class StockReservationConfiguration : IEntityTypeConfiguration<StockReservation>
{
    public void Configure(EntityTypeBuilder<StockReservation> builder)
    {
        builder.ToTable("stock_reservations");
        builder.Property(r => r.Status).HasConversion(new SnakeCaseEnumConverter<StockReservationStatus>()).HasMaxLength(20);
        builder.HasIndex(r => r.PartUsageId).IsUnique();
        builder.HasIndex(r => new { r.ServiceOrderId, r.Status });
    }
}

internal sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> builder)
    {
        builder.ToTable("stock_movements");
        builder.Property(m => m.Type).HasConversion(new SnakeCaseEnumConverter<StockMovementType>()).HasMaxLength(10);
        builder.Property(m => m.Reference).HasMaxLength(120);
        builder.HasIndex(m => new { m.PartId, m.CreatedAt });
    }
}

internal sealed class PartRepository(InventoryDbContext context) : IPartRepository
{
    private IQueryable<Part> WithOpenReservations => context.Parts.Include(p => p.Reservations.Where(r =>
        r.Status == StockReservationStatus.Pending || r.Status == StockReservationStatus.Active));

    public Task<Part?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        WithOpenReservations.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Part>> ListWithOpenReservationsForOrderAsync(Guid serviceOrderId, CancellationToken cancellationToken) =>
        await WithOpenReservations
            .Where(p => p.Reservations.Any(r => r.ServiceOrderId == serviceOrderId
                && (r.Status == StockReservationStatus.Pending || r.Status == StockReservationStatus.Active)))
            .ToListAsync(cancellationToken);

    public Task<bool> CodeExistsAsync(PartCode code, CancellationToken cancellationToken) =>
        context.Parts.AnyAsync(p => p.Code == code, cancellationToken);

    public void Add(Part part) => context.Parts.Add(part);
}

internal sealed class PartRow
{
    public Guid Id { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public decimal UnitPrice { get; init; }
    public int Stock { get; init; }
    public int Reserved { get; init; }
    public int MinimumStock { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; init; }

    public PartDto ToDto() => new(
        Id, Code, Name, UnitPrice, Stock, Reserved, Stock - Reserved, MinimumStock, Stock - Reserved < MinimumStock, CreatedAt, UpdatedAt);
}

internal sealed class ReservationRow
{
    public Guid Id { get; init; }
    public Guid ServiceOrderId { get; init; }
    public Guid PartUsageId { get; init; }
    public int Quantity { get; init; }
    public int QuantityConsumed { get; init; }
    public string Status { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
}

internal sealed class MovementRow
{
    public Guid Id { get; init; }
    public string Type { get; init; } = string.Empty;
    public int Quantity { get; init; }
    public string Reference { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
}

internal sealed class PartQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListPartsQuery, PagedList<PartDto>>,
    IRequestHandler<GetPartQuery, PartDetailDto?>
{
    private const string Columns = "id, code, name, unit_price, stock, reserved, minimum_stock, created_at, updated_at";

    public async Task<PagedList<PartDto>> Handle(ListPartsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@search::text IS NULL OR code ILIKE @search OR name ILIKE @search)
              AND (@lowStockOnly = false OR stock - reserved < minimum_stock)
            """;
        var parameters = new { search = Sql.Like(query.Search), lowStockOnly = query.LowStockOnly, limit = query.Page.Size, offset = query.Page.Offset };

        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM parts {filter}", parameters);
        var rows = await connection.QueryAsync<PartRow>($"SELECT {Columns} FROM parts {filter} ORDER BY name LIMIT @limit OFFSET @offset", parameters);
        return PagedList<PartDto>.Create(rows.Select(r => r.ToDto()).ToList(), query.Page, total);
    }

    public async Task<PartDetailDto?> Handle(GetPartQuery query, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var part = await connection.QuerySingleOrDefaultAsync<PartRow>($"SELECT {Columns} FROM parts WHERE id = @id", new { id = query.PartId });
        if (part is null)
        {
            return null;
        }

        var reservations = await connection.QueryAsync<ReservationRow>("""
            SELECT id, service_order_id, part_usage_id, quantity, quantity_consumed, status, created_at
            FROM stock_reservations WHERE part_id = @id AND status IN ('pending', 'active') ORDER BY created_at
            """, new { id = query.PartId });
        var movements = await connection.QueryAsync<MovementRow>("""
            SELECT id, type, quantity, reference, created_at
            FROM stock_movements WHERE part_id = @id ORDER BY created_at DESC LIMIT 20
            """, new { id = query.PartId });

        return new PartDetailDto(
            part.ToDto(),
            reservations.Select(r => new StockReservationDto(r.Id, r.ServiceOrderId, r.PartUsageId, r.Quantity, r.QuantityConsumed, r.Status, r.CreatedAt)).ToList(),
            movements.Select(m => new StockMovementDto(m.Id, m.Type, m.Quantity, m.Reference, m.CreatedAt)).ToList());
    }
}

public sealed class PartRequestedConsumer(ISender sender, ICorrelationContext correlation, ILogger<PartRequestedConsumer> logger)
    : MotoFlowConsumer<PartRequested>(correlation, logger)
{
    protected override Task HandleAsync(PartRequested message, CancellationToken cancellationToken) =>
        sender.Send(new ReservePartCommand(message.ServiceOrderId, message.PartUsageId, message.PartId, message.Quantity), cancellationToken);
}

public sealed class ServiceCompletedConsumer(ISender sender, ICorrelationContext correlation, ILogger<ServiceCompletedConsumer> logger)
    : MotoFlowConsumer<ServiceCompleted>(correlation, logger)
{
    protected override Task HandleAsync(ServiceCompleted message, CancellationToken cancellationToken) =>
        sender.Send(
            new ConsumeOrderPartsCommand(message.ServiceOrderId, message.Parts.ToDictionary(p => p.PartUsageId, p => p.QuantityUsed)),
            cancellationToken);
}

public sealed class ServiceOrderCancelledConsumer(ISender sender, ICorrelationContext correlation, ILogger<ServiceOrderCancelledConsumer> logger)
    : MotoFlowConsumer<ServiceOrderCancelled>(correlation, logger)
{
    protected override Task HandleAsync(ServiceOrderCancelled message, CancellationToken cancellationToken) =>
        sender.Send(new ReleaseOrderReservationsCommand(message.ServiceOrderId), cancellationToken);
}

public static class DependencyInjection
{
    public static IServiceCollection AddInventoryServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddApplicationLayer(typeof(RegisterPartCommand).Assembly, typeof(DependencyInjection).Assembly);
        services.AddMotoFlowPersistence<InventoryDbContext>(configuration);
        services.AddMotoFlowMessaging<InventoryDbContext>(configuration, "inventory", bus =>
        {
            bus.AddConsumer<PartRequestedConsumer>();
            bus.AddConsumer<ServiceCompletedConsumer>();
            bus.AddConsumer<ServiceOrderCancelledConsumer>();
        });
        services.AddScoped<IPartRepository, PartRepository>();
        return services;
    }

    public static async Task SeedInventoryAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var context = services.GetRequiredService<InventoryDbContext>();
        var demoData = services.GetRequiredService<IConfiguration>().GetValue("Seed:DemoData", false);
        if (!demoData || await context.Parts.AnyAsync(cancellationToken))
        {
            return;
        }

        var sender = services.GetRequiredService<ISender>();
        RegisterPartCommand[] parts =
        [
            new("ACE-10W40", "Aceite 10W-40 (1 litro)", 85m, 10, 40),
            new("FIL-ACE-01", "Filtro de aceite", 45m, 8, 25),
            new("FIL-AIR-01", "Filtro de aire", 70m, 4, 3),
            new("PAS-FRE-DEL", "Pastillas de freno delanteras", 120m, 5, 15),
            new("PAS-FRE-TRA", "Pastillas de freno traseras", 110m, 5, 12),
            new("BUJ-NGK-01", "Bujía NGK", 35m, 10, 30),
            new("KIT-ARR-01", "Kit de arrastre (cadena y piñones)", 650m, 2, 4),
            new("LLA-DEL-17", "Llanta delantera 17 pulgadas", 480m, 2, 6),
        ];

        foreach (var part in parts)
        {
            await sender.Send(part, cancellationToken);
        }
    }
}

public sealed class InventoryDesignTimeFactory : IDesignTimeDbContextFactory<InventoryDbContext>
{
    public InventoryDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<InventoryDbContext>()
            .UseNpgsql("Host=localhost;Database=inventory_db")
            .UseSnakeCaseNamingConvention()
            .Options);
}
