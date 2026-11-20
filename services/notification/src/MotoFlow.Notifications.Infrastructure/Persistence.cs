using System.Net;
using System.Net.Mail;
using Dapper;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.BuildingBlocks.Infrastructure;
using MotoFlow.Notifications.Application;
using MotoFlow.Notifications.Domain;

namespace MotoFlow.Notifications.Infrastructure;

public sealed class NotificationDbContext(DbContextOptions<NotificationDbContext> options, IDomainEventDispatcher? dispatcher = null)
    : MotoFlowDbContext(options, dispatcher)
{
    public DbSet<Contact> Contacts => Set<Contact>();
    public DbSet<Notification> Notifications => Set<Notification>();
}

internal sealed class ContactConfiguration : IEntityTypeConfiguration<Contact>
{
    public void Configure(EntityTypeBuilder<Contact> builder)
    {
        builder.ToTable("contacts_ref");
        builder.Property(c => c.FullName).HasMaxLength(120);
        builder.Property(c => c.Email).HasMaxLength(160);
        builder.Property(c => c.Phone).HasMaxLength(20);
    }
}

internal sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("notifications");
        builder.Property(n => n.Channel).HasConversion(new SnakeCaseEnumConverter<NotificationChannel>()).HasMaxLength(20);
        builder.Property(n => n.Status).HasConversion(new SnakeCaseEnumConverter<NotificationStatus>()).HasMaxLength(20);
        builder.Property(n => n.RecipientName).HasMaxLength(120);
        builder.Property(n => n.RecipientEmail).HasMaxLength(160);
        builder.Property(n => n.TargetRole).HasMaxLength(30);
        builder.Property(n => n.Subject).HasMaxLength(200);
        builder.Property(n => n.Body).HasMaxLength(2000);
        builder.Property(n => n.EventType).HasMaxLength(60);
        builder.Property(n => n.LastError).HasMaxLength(500);
        builder.HasIndex(n => new { n.Channel, n.Status });
        builder.HasIndex(n => n.TargetUserId);
        builder.HasIndex(n => n.TargetRole);
        builder.HasIndex(n => n.RecipientCustomerId);
    }
}

internal sealed class ContactRepository(NotificationDbContext context) : IContactRepository
{
    public Task<Contact?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Contacts.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public void Add(Contact contact) => context.Contacts.Add(contact);
}

internal sealed class NotificationRepository(NotificationDbContext context) : INotificationRepository
{
    public Task<Notification?> GetAsync(Guid id, CancellationToken cancellationToken) =>
        context.Notifications.FirstOrDefaultAsync(n => n.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Notification>> ListPendingEmailsAsync(int limit, CancellationToken cancellationToken) =>
        await context.Notifications
            .Where(n => n.Channel == NotificationChannel.Email && n.Status == NotificationStatus.Pending)
            .OrderBy(n => n.CreatedAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

    public void Add(Notification notification) => context.Notifications.Add(notification);
}

internal sealed class SmtpEmailSender(IConfiguration configuration) : IEmailSender
{
    public async Task SendAsync(string toEmail, string toName, string subject, string body, CancellationToken cancellationToken)
    {
        using var client = new SmtpClient(configuration["Smtp:Host"] ?? "localhost", configuration.GetValue("Smtp:Port", 1025))
        {
            EnableSsl = configuration.GetValue("Smtp:EnableSsl", false),
            DeliveryMethod = SmtpDeliveryMethod.Network,
        };
        var username = configuration["Smtp:Username"];
        if (!string.IsNullOrWhiteSpace(username))
        {
            client.Credentials = new NetworkCredential(username, configuration["Smtp:Password"]);
        }

        using var message = new MailMessage(
            new MailAddress(configuration["Smtp:From"] ?? "no-reply@motoflow.local", "MotoFlow"),
            new MailAddress(toEmail, toName))
        {
            Subject = subject,
            Body = $"Hola {toName}:\n\n{body}\n\nMotoFlow · Concesionaria y taller",
        };
        await client.SendMailAsync(message, cancellationToken);
    }
}

internal sealed class EmailDispatchWorker(IServiceScopeFactory scopes, IConfiguration configuration, ILogger<EmailDispatchWorker> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(1, configuration.GetValue("Notifications:DispatchSeconds", 5))));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = scopes.CreateScope();
                var processed = await scope.ServiceProvider.GetRequiredService<ISender>().Send(new DispatchPendingEmailsCommand(20), stoppingToken);
                if (processed > 0)
                {
                    logger.LogInformation("Processed {Count} pending emails", processed);
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Email dispatch failed");
            }
        }
    }
}

internal sealed class NotificationRow
{
    public Guid Id { get; init; }
    public string Channel { get; init; } = string.Empty;
    public string? RecipientName { get; init; }
    public string? RecipientEmail { get; init; }
    public Guid? TargetUserId { get; init; }
    public string? TargetRole { get; init; }
    public string Subject { get; init; } = string.Empty;
    public string Body { get; init; } = string.Empty;
    public string EventType { get; init; } = string.Empty;
    public string Status { get; init; } = string.Empty;
    public int Attempts { get; init; }
    public string? LastError { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? SentAt { get; init; }
    public DateTime? ReadAt { get; init; }

    public NotificationDto ToDto() => new(
        Id, Channel, RecipientName, RecipientEmail, TargetUserId, TargetRole, Subject, Body, EventType, Status, Attempts, LastError,
        CreatedAt, SentAt, ReadAt);
}

internal sealed class NotificationQueries(IDbConnectionFactory connections) :
    IRequestHandler<ListMyNotificationsQuery, PagedList<NotificationDto>>,
    IRequestHandler<ListSentNotificationsQuery, PagedList<NotificationDto>>
{
    private const string Columns = """
        id, channel, recipient_name, recipient_email, target_user_id, target_role, subject, body, event_type, status, attempts,
        last_error, created_at, sent_at, read_at
        """;

    public async Task<PagedList<NotificationDto>> Handle(ListMyNotificationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE channel = 'in_app'
              AND (target_user_id = @userId OR target_role = ANY(@roles))
              AND (@unreadOnly = false OR read_at IS NULL)
            """;
        var parameters = new
        {
            userId = query.UserId,
            roles = query.Roles.ToArray(),
            unreadOnly = query.UnreadOnly,
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };
        return await PageAsync(filter, parameters, query.Page, cancellationToken);
    }

    public async Task<PagedList<NotificationDto>> Handle(ListSentNotificationsQuery query, CancellationToken cancellationToken)
    {
        const string filter = """
            WHERE (@channel::text IS NULL OR channel = @channel)
              AND (@status::text IS NULL OR status = @status)
              AND (@customerId::uuid IS NULL OR recipient_customer_id = @customerId)
            """;
        var parameters = new
        {
            channel = query.Channel,
            status = query.Status,
            customerId = query.CustomerId,
            limit = query.Page.Size,
            offset = query.Page.Offset,
        };
        return await PageAsync(filter, parameters, query.Page, cancellationToken);
    }

    private async Task<PagedList<NotificationDto>> PageAsync(string filter, object parameters, PageRequest page, CancellationToken cancellationToken)
    {
        await using var connection = await connections.OpenAsync(cancellationToken);
        var total = await connection.ExecuteScalarAsync<int>($"SELECT count(*) FROM notifications {filter}", parameters);
        var rows = await connection.QueryAsync<NotificationRow>(
            $"SELECT {Columns} FROM notifications {filter} ORDER BY created_at DESC LIMIT @limit OFFSET @offset", parameters);
        return PagedList<NotificationDto>.Create(rows.Select(r => r.ToDto()).ToList(), page, total);
    }
}

public sealed class NotificationDesignTimeFactory : IDesignTimeDbContextFactory<NotificationDbContext>
{
    public NotificationDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<NotificationDbContext>()
            .UseNpgsql("Host=localhost;Database=notification_db")
            .UseSnakeCaseNamingConvention()
            .Options);
}
