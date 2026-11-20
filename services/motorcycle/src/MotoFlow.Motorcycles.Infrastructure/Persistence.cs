using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Motorcycles.Application;
using MotoFlow.Motorcycles.Domain;

namespace MotoFlow.Motorcycles.Infrastructure;

public sealed class MotorcycleDbContext(DbContextOptions<MotorcycleDbContext> options, IDomainEventDispatcher? dispatcher = null)
    : MotoFlowDbContext(options, dispatcher)
{
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<MotorcycleModel> Models => Set<MotorcycleModel>();
    public DbSet<MotorcycleUnit> Units => Set<MotorcycleUnit>();
}

internal sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> builder)
    {
        builder.ToTable("brands");
        builder.Property(b => b.Name).HasMaxLength(60);
        builder.HasIndex(b => b.Name).IsUnique();
    }
}

internal sealed class ModelConfiguration : IEntityTypeConfiguration<MotorcycleModel>
{
    public void Configure(EntityTypeBuilder<MotorcycleModel> builder)
    {
        builder.ToTable("models");
        builder.Property(m => m.Name).HasMaxLength(80);
        builder.Property(m => m.Category).HasMaxLength(40);
        builder.HasIndex(m => new { m.BrandId, m.Name }).IsUnique();
        builder.HasOne<Brand>().WithMany().HasForeignKey(m => m.BrandId);
        builder.HasMany(m => m.Versions).WithOne().HasForeignKey(v => v.ModelId);
        builder.Navigation(m => m.Versions).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

internal sealed class VersionConfiguration : IEntityTypeConfiguration<MotorcycleVersion>
{
    public void Configure(EntityTypeBuilder<MotorcycleVersion> builder)
    {
        builder.ToTable("versions");
        builder.Property(v => v.Name).HasMaxLength(60);
        builder.Property(v => v.BasePrice).HasPrecision(12, 2);
        builder.HasIndex(v => new { v.ModelId, v.Name }).IsUnique();
    }
}

internal sealed class UnitConfiguration : IEntityTypeConfiguration<MotorcycleUnit>
{
    public void Configure(EntityTypeBuilder<MotorcycleUnit> builder)
    {
        builder.ToTable("units");
        builder.Ignore(u => u.Identifier);
        builder.Property(u => u.Origin).HasConversion(new SnakeCaseEnumConverter<UnitOrigin>()).HasMaxLength(20);
        builder.Property(u => u.Status).HasConversion(new SnakeCaseEnumConverter<UnitStatus>()).HasMaxLength(20);
        builder.Property(u => u.Vin).HasMaxLength(17).HasConversion(v => v!.Value, v => Vin.Create(v));
        builder.Property(u => u.SerialNumber).HasMaxLength(30).HasConversion(s => s!.Value, s => SerialNumber.Create(s));
        builder.Property(u => u.Brand).HasMaxLength(60);
        builder.Property(u => u.Model).HasMaxLength(80);
        builder.Property(u => u.VersionName).HasMaxLength(60);
        builder.Property(u => u.Color).HasMaxLength(40);
        builder.Property(u => u.OwnerName).HasMaxLength(120);
        builder.Property(u => u.Price).HasPrecision(12, 2);
        builder.Property(u => u.RowVersion).IsConcurrencyToken();
        builder.HasIndex(u => u.Vin).IsUnique();
        builder.HasIndex(u => u.SerialNumber).IsUnique();
        builder.HasIndex(u => u.Status);
        builder.HasIndex(u => u.VersionId);
        builder.HasIndex(u => u.OwnerId);
    }
}

internal sealed class BrandRepository(MotorcycleDbContext context) : IBrandRepository
{
    public Task<Brand?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Brands.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

    public Task<bool> NameExistsAsync(string name, CancellationToken cancellationToken) =>
        context.Brands.AnyAsync(b => b.Name.ToLower() == name.ToLower(), cancellationToken);

    public void Add(Brand brand) => context.Brands.Add(brand);
}

internal sealed class ModelRepository(MotorcycleDbContext context) : IModelRepository
{
    public Task<MotorcycleModel?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Models.Include(m => m.Versions).FirstOrDefaultAsync(m => m.Id == id, cancellationToken);

    public Task<MotorcycleModel?> FindByVersionAsync(Guid versionId, CancellationToken cancellationToken) =>
        context.Models.Include(m => m.Versions).FirstOrDefaultAsync(m => m.Versions.Any(v => v.Id == versionId), cancellationToken);

    public Task<bool> NameExistsAsync(Guid brandId, string name, CancellationToken cancellationToken) =>
        context.Models.AnyAsync(m => m.BrandId == brandId && m.Name.ToLower() == name.ToLower(), cancellationToken);

    public void Add(MotorcycleModel model) => context.Models.Add(model);
}

internal sealed class UnitRepository(MotorcycleDbContext context) : IUnitRepository
{
    public Task<MotorcycleUnit?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Units.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

    public Task<bool> VinExistsAsync(Vin vin, CancellationToken cancellationToken) =>
        context.Units.AnyAsync(u => u.Vin == vin, cancellationToken);

    public Task<bool> SerialNumberExistsAsync(SerialNumber serialNumber, CancellationToken cancellationToken) =>
        context.Units.AnyAsync(u => u.SerialNumber == serialNumber, cancellationToken);

    public void Add(MotorcycleUnit unit) => context.Units.Add(unit);
}

public sealed class MotorcycleDesignTimeFactory : IDesignTimeDbContextFactory<MotorcycleDbContext>
{
    public MotorcycleDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<MotorcycleDbContext>()
            .UseNpgsql("Host=localhost;Database=motorcycle_db")
            .UseSnakeCaseNamingConvention()
            .Options);
}
