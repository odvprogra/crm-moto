using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Notifications.Domain;

public enum NotificationChannel
{
    Email,
    InApp,
}

public enum NotificationStatus
{
    Pending,
    Sent,
    Failed,
    Skipped,
}

public sealed class Contact : AggregateRoot
{
    private Contact()
    {
    }

    public string FullName { get; private set; } = string.Empty;
    public string? Email { get; private set; }
    public string Phone { get; private set; } = string.Empty;
    public DateTime UpdatedAt { get; private set; }

    public static Contact Create(Guid customerId, DateTime now)
    {
        var contact = new Contact { UpdatedAt = now };
        contact.Id = customerId;
        return contact;
    }

    public void Update(string fullName, string phone, string? email, DateTime now)
    {
        FullName = fullName;
        Phone = phone;
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim();
        UpdatedAt = now;
    }
}

public sealed record NotificationContent(string Subject, string Body);

public sealed record NotificationSentDomainEvent(Guid NotificationId, NotificationChannel Channel) : DomainEvent;

public sealed record NotificationFailedDomainEvent(Guid NotificationId, string Error) : DomainEvent;

public sealed class Notification : AggregateRoot
{
    public const int MaxAttempts = 3;

    private Notification()
    {
    }

    public NotificationChannel Channel { get; private set; }
    public Guid? RecipientCustomerId { get; private set; }
    public string? RecipientName { get; private set; }
    public string? RecipientEmail { get; private set; }
    public Guid? TargetUserId { get; private set; }
    public string? TargetRole { get; private set; }
    public string Subject { get; private set; } = string.Empty;
    public string Body { get; private set; } = string.Empty;
    public string EventType { get; private set; } = string.Empty;
    public Guid SourceEventId { get; private set; }
    public NotificationStatus Status { get; private set; }
    public int Attempts { get; private set; }
    public string? LastError { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? SentAt { get; private set; }
    public DateTime? ReadAt { get; private set; }

    public static Notification ForCustomer(
        Guid customerId, Contact? contact, NotificationContent content, string eventType, Guid sourceEventId, DateTime now)
    {
        var notification = New(NotificationChannel.Email, content, eventType, sourceEventId, now);
        notification.RecipientCustomerId = customerId;
        notification.RecipientName = contact?.FullName;
        notification.RecipientEmail = contact?.Email;

        if (contact?.Email is null)
        {
            notification.Status = NotificationStatus.Skipped;
            notification.LastError = contact is null
                ? "No tenemos los datos de contacto del cliente."
                : "El cliente no tiene correo registrado.";
        }

        return notification;
    }

    public static Notification ForStaff(Guid? targetUserId, string? targetRole, NotificationContent content, string eventType, Guid sourceEventId, DateTime now)
    {
        if (targetUserId is null && string.IsNullOrWhiteSpace(targetRole))
        {
            throw new DomainException("notification.recipient_required", "El aviso interno necesita un usuario o un rol destinatario.");
        }

        var notification = New(NotificationChannel.InApp, content, eventType, sourceEventId, now);
        notification.TargetUserId = targetUserId;
        notification.TargetRole = targetRole;
        notification.Status = NotificationStatus.Sent;
        notification.SentAt = now;
        return notification;
    }

    public void MarkSent(DateTime now)
    {
        Attempts++;
        Status = NotificationStatus.Sent;
        SentAt = now;
        LastError = null;
        Raise(new NotificationSentDomainEvent(Id, Channel));
    }

    public void MarkAttemptFailed(string error)
    {
        Attempts++;
        LastError = error;
        if (Attempts >= MaxAttempts)
        {
            Status = NotificationStatus.Failed;
            Raise(new NotificationFailedDomainEvent(Id, error));
        }
    }

    public void MarkRead(DateTime now)
    {
        if (Channel != NotificationChannel.InApp)
        {
            throw new DomainException("notification.not_in_app", "Solo los avisos internos se marcan como leídos.");
        }

        ReadAt ??= now;
    }

    private static Notification New(NotificationChannel channel, NotificationContent content, string eventType, Guid sourceEventId, DateTime now) => new()
    {
        Channel = channel,
        Subject = Guard.Required(content.Subject, "notification.subject_required", "El aviso necesita un asunto."),
        Body = Guard.Required(content.Body, "notification.body_required", "El aviso necesita un mensaje."),
        EventType = eventType,
        SourceEventId = sourceEventId,
        Status = NotificationStatus.Pending,
        CreatedAt = now,
    };
}
