using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Sales.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Infrastructure;

public sealed class SalesDbContext(DbContextOptions<SalesDbContext> options, IDomainEventDispatcher? dispatcher = null)
    : MotoFlowDbContext(options, dispatcher)
{
    public const string QuotationNumbers = "quotation_numbers";
    public const string SaleNumbers = "sale_numbers";
    public const string OpportunityNumbers = "opportunity_numbers";

    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Quotation> Quotations => Set<Quotation>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<Sale> Sales => Set<Sale>();
    public DbSet<Opportunity> Opportunities => Set<Opportunity>();
    public DbSet<Seller> Sellers => Set<Seller>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasSequence<long>(QuotationNumbers);
        modelBuilder.HasSequence<long>(SaleNumbers);
        modelBuilder.HasSequence<long>(OpportunityNumbers);
        base.OnModelCreating(modelBuilder);
    }
}

internal static class UnitSnapshotMapping
{
    public static void MapUnit<TOwner>(this OwnedNavigationBuilder<TOwner, UnitSnapshot> unit) where TOwner : class
    {
        unit.Property(u => u.UnitId).HasColumnName("unit_id");
        unit.Property(u => u.Identifier).HasColumnName("unit_identifier").HasMaxLength(30);
        unit.Property(u => u.Description).HasColumnName("unit_description").HasMaxLength(200);
        unit.Property(u => u.Color).HasColumnName("unit_color").HasMaxLength(40);
        unit.Property(u => u.Price).HasColumnName("unit_price").HasPrecision(12, 2);
    }

    public static void MapSeller(this ComplexPropertyBuilder<SellerRef> seller)
    {
        seller.Property(s => s.Id).HasColumnName("seller_id");
        seller.Property(s => s.Name).HasColumnName("seller_name").HasMaxLength(120);
    }
}

internal sealed class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.ToTable("customers");
        builder.Property(c => c.Type).HasConversion(new SnakeCaseEnumConverter<CustomerType>()).HasMaxLength(20);
        builder.Property(c => c.FullName).HasMaxLength(120);
        builder.Property(c => c.DocumentId).HasMaxLength(20).HasConversion(d => d!.Value, d => DocumentId.Create(d));
        builder.Property(c => c.Email).HasMaxLength(160).HasConversion(e => e!.Value, e => Email.Create(e));
        builder.Property(c => c.Phone).HasMaxLength(20);
        builder.Property(c => c.Interest).HasMaxLength(300);
        builder.HasIndex(c => c.DocumentId).IsUnique();
        builder.HasIndex(c => c.FullName);
    }
}

internal sealed class QuotationConfiguration : IEntityTypeConfiguration<Quotation>
{
    public void Configure(EntityTypeBuilder<Quotation> builder)
    {
        builder.ToTable("quotations");
        builder.Property(q => q.Number).HasMaxLength(20);
        builder.HasIndex(q => q.Number).IsUnique();
        builder.Property(q => q.CustomerName).HasMaxLength(120);
        builder.OwnsOne(q => q.Unit, unit => unit.MapUnit());
        builder.ComplexProperty(q => q.Seller, seller => seller.MapSeller());
        builder.HasIndex(q => q.OpportunityId);
        builder.Property(q => q.Status).HasConversion(new SnakeCaseEnumConverter<QuotationStatus>()).HasMaxLength(20);
        builder.Property(q => q.DiscountType).HasConversion(new SnakeCaseEnumConverter<DiscountType>()).HasMaxLength(20);
        builder.Property(q => q.DiscountValue).HasPrecision(12, 2);
        builder.Property(q => q.Subtotal).HasPrecision(12, 2);
        builder.Property(q => q.DiscountAmount).HasPrecision(12, 2);
        builder.Property(q => q.Total).HasPrecision(12, 2);
        builder.HasMany(q => q.Items).WithOne().HasForeignKey(i => i.QuotationId);
        builder.Navigation(q => q.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasIndex(q => q.Status);
        builder.HasIndex(q => q.CustomerId);
    }
}

internal sealed class QuotationItemConfiguration : IEntityTypeConfiguration<QuotationItem>
{
    public void Configure(EntityTypeBuilder<QuotationItem> builder)
    {
        builder.ToTable("quotation_items");
        builder.Ignore(i => i.Total);
        builder.Property(i => i.Description).HasMaxLength(120);
        builder.Property(i => i.UnitPrice).HasPrecision(12, 2);
    }
}

internal sealed class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder)
    {
        builder.ToTable("reservations");
        builder.Property(r => r.CustomerName).HasMaxLength(120);
        builder.OwnsOne(r => r.Unit, unit => unit.MapUnit());
        builder.ComplexProperty(r => r.Seller, seller => seller.MapSeller());
        builder.Property(r => r.Status).HasConversion(new SnakeCaseEnumConverter<ReservationStatus>()).HasMaxLength(20);
        builder.Property(r => r.Reason).HasMaxLength(300);
        builder.HasIndex(r => r.Status);
        builder.HasIndex(r => r.CustomerId);
    }
}

internal sealed class SaleConfiguration : IEntityTypeConfiguration<Sale>
{
    public void Configure(EntityTypeBuilder<Sale> builder)
    {
        builder.ToTable("sales");
        builder.Property(s => s.Number).HasMaxLength(20);
        builder.HasIndex(s => s.Number).IsUnique();
        builder.Property(s => s.CustomerName).HasMaxLength(120);
        builder.OwnsOne(s => s.Unit, unit => unit.MapUnit());
        builder.ComplexProperty(s => s.Seller, seller => seller.MapSeller());
        builder.Property(s => s.Total).HasPrecision(12, 2);
        builder.Property(s => s.PaymentMethod).HasConversion(new SnakeCaseEnumConverter<PaymentMethod>()).HasMaxLength(20);
        builder.Property(s => s.PaymentReference).HasMaxLength(60);
        builder.Property(s => s.Status).HasConversion(new SnakeCaseEnumConverter<SaleStatus>()).HasMaxLength(30);
        builder.Property(s => s.DeliveryNotes).HasMaxLength(300);
        builder.Property(s => s.CancelReason).HasMaxLength(300);
        builder.HasIndex(s => s.Status);
        builder.HasIndex(s => s.CustomerId);
    }
}

internal sealed class OpportunityConfiguration : IEntityTypeConfiguration<Opportunity>
{
    public void Configure(EntityTypeBuilder<Opportunity> builder)
    {
        builder.ToTable("opportunities");
        builder.Ignore(o => o.IsOpen);
        builder.Property(o => o.Number).HasMaxLength(20);
        builder.HasIndex(o => o.Number).IsUnique();
        builder.Property(o => o.CustomerName).HasMaxLength(120);
        builder.ComplexProperty(o => o.Seller, seller => seller.MapSeller());
        builder.Property(o => o.Source).HasConversion(new SnakeCaseEnumConverter<LeadSource>()).HasMaxLength(20);
        builder.Property(o => o.Interest).HasMaxLength(200);
        builder.Property(o => o.Budget).HasPrecision(12, 2);
        builder.Property(o => o.PaymentPreference).HasConversion(new SnakeCaseEnumConverter<PaymentPreference>()).HasMaxLength(20);
        builder.Property(o => o.Stage).HasConversion(new SnakeCaseEnumConverter<OpportunityStage>()).HasMaxLength(20);
        builder.Property(o => o.LostReason).HasMaxLength(300);
        builder.Property(o => o.LostReasonCode).HasConversion(new SnakeCaseEnumConverter<LostReasonCode>()).HasMaxLength(30);
        builder.Property(o => o.NextActionNote).HasMaxLength(300);
        builder.HasIndex(o => o.NextActionAt);
        builder.HasMany(o => o.Activities).WithOne().HasForeignKey(a => a.OpportunityId);
        builder.Navigation(o => o.Activities).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasIndex(o => o.Stage);
        builder.HasIndex(o => o.CustomerId);
    }
}

internal sealed class OpportunityActivityConfiguration : IEntityTypeConfiguration<OpportunityActivity>
{
    public void Configure(EntityTypeBuilder<OpportunityActivity> builder)
    {
        builder.ToTable("opportunity_activities");
        builder.Property(a => a.Type).HasConversion(new SnakeCaseEnumConverter<ActivityType>()).HasMaxLength(20);
        builder.Property(a => a.Notes).HasMaxLength(500);
        builder.Property(a => a.AuthorName).HasMaxLength(120);
        builder.HasIndex(a => new { a.OpportunityId, a.OccurredAt });
    }
}

internal sealed class SellerConfiguration : IEntityTypeConfiguration<Seller>
{
    public void Configure(EntityTypeBuilder<Seller> builder)
    {
        builder.ToTable("sellers");
        builder.Property(s => s.FullName).HasMaxLength(120);
    }
}

internal sealed class CustomerRepository(SalesDbContext context) : ICustomerRepository
{
    public Task<Customer?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Customers.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public Task<bool> DocumentExistsAsync(DocumentId documentId, CancellationToken cancellationToken) =>
        context.Customers.AnyAsync(c => c.DocumentId == documentId, cancellationToken);

    public void Add(Customer customer) => context.Customers.Add(customer);
}

internal sealed class QuotationRepository(SalesDbContext context) : IQuotationRepository
{
    public Task<Quotation?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Quotations.Include(q => q.Items).FirstOrDefaultAsync(q => q.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Quotation>> ListOpenPastValidityAsync(DateTime now, CancellationToken cancellationToken) =>
        await context.Quotations
            .Where(q => (q.Status == QuotationStatus.Created || q.Status == QuotationStatus.Sent) && q.ValidUntil < now)
            .ToListAsync(cancellationToken);

    public async Task<string> NextNumberAsync(CancellationToken cancellationToken) =>
        $"COT-{await context.NextValueAsync(SalesDbContext.QuotationNumbers, cancellationToken):D6}";

    public void Add(Quotation quotation) => context.Quotations.Add(quotation);
}

internal sealed class ReservationRepository(SalesDbContext context) : IReservationRepository
{
    public Task<Reservation?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Reservations.FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Reservation>> ListActivePastExpirationAsync(DateTime now, CancellationToken cancellationToken) =>
        await context.Reservations
            .Where(r => r.Status == ReservationStatus.Active && r.ExpiresAt <= now)
            .ToListAsync(cancellationToken);

    public void Add(Reservation reservation) => context.Reservations.Add(reservation);
}

internal sealed class SaleRepository(SalesDbContext context) : ISaleRepository
{
    public Task<Sale?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Sales.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

    public async Task<string> NextNumberAsync(CancellationToken cancellationToken) =>
        $"VTA-{await context.NextValueAsync(SalesDbContext.SaleNumbers, cancellationToken):D6}";

    public void Add(Sale sale) => context.Sales.Add(sale);
}

internal sealed class OpportunityRepository(SalesDbContext context) : IOpportunityRepository
{
    public Task<Opportunity?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Opportunities.Include(o => o.Activities).FirstOrDefaultAsync(o => o.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Opportunity>> ListDueFollowUpsAsync(DateTime now, CancellationToken cancellationToken) =>
        await context.Opportunities
            .Where(o => o.NextActionAt != null && o.NextActionAt <= now && o.NextActionRemindedAt == null
                && o.Stage != OpportunityStage.Won && o.Stage != OpportunityStage.Lost)
            .OrderBy(o => o.NextActionAt)
            .Take(50)
            .ToListAsync(cancellationToken);

    public async Task<string> NextNumberAsync(CancellationToken cancellationToken) =>
        $"OPO-{await context.NextValueAsync(SalesDbContext.OpportunityNumbers, cancellationToken):D6}";

    public void Add(Opportunity opportunity) => context.Opportunities.Add(opportunity);
}

internal sealed class SellerRepository(SalesDbContext context) : ISellerRepository
{
    public Task<Seller?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Sellers.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

    public void Add(Seller seller) => context.Sellers.Add(seller);
}

internal static class SequenceExtensions
{
    public static Task<long> NextValueAsync(this DbContext context, string sequence, CancellationToken cancellationToken) =>
        context.Database
            .SqlQuery<long>($"SELECT nextval({sequence}::regclass) AS \"Value\"")
            .SingleAsync(cancellationToken);
}

public sealed class SalesDesignTimeFactory : IDesignTimeDbContextFactory<SalesDbContext>
{
    public SalesDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<SalesDbContext>()
            .UseNpgsql("Host=localhost;Database=sales_db")
            .UseSnakeCaseNamingConvention()
            .Options);
}
