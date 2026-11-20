using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Workshop.Application;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Infrastructure;

public sealed class WorkshopDbContext(DbContextOptions<WorkshopDbContext> options, IDomainEventDispatcher? dispatcher = null)
    : MotoFlowDbContext(options, dispatcher)
{
    public const string OrderNumbers = "service_order_numbers";

    public DbSet<ServiceOrder> ServiceOrders => Set<ServiceOrder>();
    public DbSet<Technician> Technicians => Set<Technician>();
    public DbSet<MotorcycleRef> Motorcycles => Set<MotorcycleRef>();
    public DbSet<MaintenanceRecord> MaintenanceRecords => Set<MaintenanceRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasSequence<long>(OrderNumbers);
        base.OnModelCreating(modelBuilder);
    }
}

internal sealed class ServiceOrderConfiguration : IEntityTypeConfiguration<ServiceOrder>
{
    public void Configure(EntityTypeBuilder<ServiceOrder> builder)
    {
        builder.ToTable("service_orders");
        builder.Ignore(o => o.LaborTotal);
        builder.Ignore(o => o.PartsTotal);
        builder.Ignore(o => o.Total);
        builder.Property(o => o.Number).HasMaxLength(20);
        builder.HasIndex(o => o.Number).IsUnique();
        builder.Property(o => o.MotorcycleIdentifier).HasMaxLength(30);
        builder.Property(o => o.MotorcycleDescription).HasMaxLength(200);
        builder.Property(o => o.OwnerName).HasMaxLength(120);
        builder.Property(o => o.Reason).HasMaxLength(500);
        builder.Property(o => o.Status).HasConversion(new SnakeCaseEnumConverter<ServiceOrderStatus>()).HasMaxLength(30);
        builder.Property(o => o.TechnicianName).HasMaxLength(120);
        builder.Property(o => o.Diagnosis).HasMaxLength(2000);
        builder.Property(o => o.QualityNotes).HasMaxLength(1000);
        builder.Property(o => o.CancelReason).HasMaxLength(300);
        builder.HasIndex(o => o.Status);
        builder.HasIndex(o => o.TechnicianId);
        builder.HasIndex(o => o.MotorcycleId);

        builder.HasMany(o => o.WorkItems).WithOne().HasForeignKey(w => w.ServiceOrderId);
        builder.HasMany(o => o.PartUsages).WithOne().HasForeignKey(p => p.ServiceOrderId);
        builder.HasMany(o => o.Observations).WithOne().HasForeignKey(o => o.ServiceOrderId);
        builder.HasMany(o => o.History).WithOne().HasForeignKey(h => h.ServiceOrderId);
        builder.Navigation(o => o.WorkItems).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Navigation(o => o.PartUsages).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Navigation(o => o.Observations).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Navigation(o => o.History).HasField("_history").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

internal sealed class WorkItemConfiguration : IEntityTypeConfiguration<WorkItem>
{
    public void Configure(EntityTypeBuilder<WorkItem> builder)
    {
        builder.ToTable("work_items");
        builder.Property(w => w.Description).HasMaxLength(300);
        builder.Property(w => w.LaborCost).HasPrecision(12, 2);
        builder.Property(w => w.CreatedBy).HasMaxLength(120);
    }
}

internal sealed class PartUsageConfiguration : IEntityTypeConfiguration<PartUsage>
{
    public void Configure(EntityTypeBuilder<PartUsage> builder)
    {
        builder.ToTable("part_usages");
        builder.Ignore(p => p.Cost);
        builder.Property(p => p.PartCode).HasMaxLength(30);
        builder.Property(p => p.PartName).HasMaxLength(120);
        builder.Property(p => p.UnitPrice).HasPrecision(12, 2);
        builder.Property(p => p.Status).HasConversion(new SnakeCaseEnumConverter<PartUsageStatus>()).HasMaxLength(20);
        builder.Property(p => p.RequestedBy).HasMaxLength(120);
    }
}

internal sealed class ObservationConfiguration : IEntityTypeConfiguration<Observation>
{
    public void Configure(EntityTypeBuilder<Observation> builder)
    {
        builder.ToTable("observations");
        builder.Property(o => o.Text).HasMaxLength(1000);
        builder.Property(o => o.AuthorName).HasMaxLength(120);
    }
}

internal sealed class StatusChangeConfiguration : IEntityTypeConfiguration<StatusChange>
{
    public void Configure(EntityTypeBuilder<StatusChange> builder)
    {
        builder.ToTable("status_history");
        builder.Property(h => h.FromStatus).HasConversion(new SnakeCaseEnumConverter<ServiceOrderStatus>()).HasMaxLength(30);
        builder.Property(h => h.ToStatus).HasConversion(new SnakeCaseEnumConverter<ServiceOrderStatus>()).HasMaxLength(30);
        builder.Property(h => h.ChangedBy).HasMaxLength(120);
        builder.Property(h => h.Note).HasMaxLength(1000);
    }
}

internal sealed class TechnicianConfiguration : IEntityTypeConfiguration<Technician>
{
    public void Configure(EntityTypeBuilder<Technician> builder)
    {
        builder.ToTable("technicians");
        builder.Property(t => t.FullName).HasMaxLength(120);
    }
}

internal sealed class MotorcycleRefConfiguration : IEntityTypeConfiguration<MotorcycleRef>
{
    public void Configure(EntityTypeBuilder<MotorcycleRef> builder)
    {
        builder.ToTable("motorcycles_ref");
        builder.Ignore(m => m.Identifier);
        builder.Ignore(m => m.Description);
        builder.Property(m => m.Vin).HasMaxLength(17);
        builder.Property(m => m.SerialNumber).HasMaxLength(30);
        builder.Property(m => m.Origin).HasMaxLength(20);
        builder.Property(m => m.Brand).HasMaxLength(60);
        builder.Property(m => m.Model).HasMaxLength(140);
        builder.Property(m => m.Color).HasMaxLength(40);
        builder.Property(m => m.OwnerName).HasMaxLength(120);
        builder.HasIndex(m => m.Vin);
        builder.HasIndex(m => m.SerialNumber);
        builder.HasIndex(m => m.OwnerId);
    }
}

internal sealed class MaintenanceRecordConfiguration : IEntityTypeConfiguration<MaintenanceRecord>
{
    public void Configure(EntityTypeBuilder<MaintenanceRecord> builder)
    {
        builder.ToTable("maintenance_records");
        builder.Property(r => r.OrderNumber).HasMaxLength(20);
        builder.Property(r => r.MotorcycleIdentifier).HasMaxLength(30);
        builder.Property(r => r.MotorcycleDescription).HasMaxLength(200);
        builder.Property(r => r.OwnerName).HasMaxLength(120);
        builder.Property(r => r.Reason).HasMaxLength(500);
        builder.Property(r => r.Diagnosis).HasMaxLength(2000);
        builder.Property(r => r.TechnicianName).HasMaxLength(120);
        builder.Property(r => r.Total).HasPrecision(12, 2);
        builder.HasIndex(r => r.ServiceOrderId).IsUnique();
        builder.HasIndex(r => r.MotorcycleId);
        builder.HasIndex(r => r.MotorcycleIdentifier);
    }
}

internal sealed class ServiceOrderRepository(WorkshopDbContext context) : IServiceOrderRepository, ITechnicianWorkload
{
    public Task<ServiceOrder?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.ServiceOrders
            .Include(o => o.WorkItems)
            .Include(o => o.PartUsages)
            .Include(o => o.Observations)
            .Include(o => o.History)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == id, cancellationToken);

    public async Task<string> NextNumberAsync(CancellationToken cancellationToken)
    {
        var next = await context.Database
            .SqlQuery<long>($"SELECT nextval({WorkshopDbContext.OrderNumbers}::regclass) AS \"Value\"")
            .SingleAsync(cancellationToken);
        return $"OS-{next:D6}";
    }

    public void Add(ServiceOrder order) => context.ServiceOrders.Add(order);

    public Task<int> CountInProgressAsync(Guid technicianId, CancellationToken cancellationToken) =>
        context.ServiceOrders.CountAsync(o => o.TechnicianId == technicianId && o.Status == ServiceOrderStatus.InProgress, cancellationToken);
}

internal sealed class TechnicianRepository(WorkshopDbContext context) : ITechnicianRepository
{
    public Task<Technician?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Technicians.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public void Add(Technician technician) => context.Technicians.Add(technician);
}

internal sealed class MotorcycleRefRepository(WorkshopDbContext context) : IMotorcycleRefRepository
{
    public Task<MotorcycleRef?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Motorcycles.FirstOrDefaultAsync(m => m.Id == id, cancellationToken);

    public void Add(MotorcycleRef motorcycle) => context.Motorcycles.Add(motorcycle);
}

internal sealed class MaintenanceRecordRepository(WorkshopDbContext context) : IMaintenanceRecordRepository
{
    public void Add(MaintenanceRecord record) => context.MaintenanceRecords.Add(record);
}

public sealed class WorkshopDesignTimeFactory : IDesignTimeDbContextFactory<WorkshopDbContext>
{
    public WorkshopDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<WorkshopDbContext>()
            .UseNpgsql("Host=localhost;Database=workshop_db")
            .UseSnakeCaseNamingConvention()
            .Options);
}
