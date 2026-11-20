using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Notifications.Domain;

namespace MotoFlow.Notifications.Application;

public interface IContactRepository
{
    Task<Contact?> GetAsync(Guid id, CancellationToken cancellationToken);
    void Add(Contact contact);
}

public interface INotificationRepository
{
    Task<Notification?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<Notification>> ListPendingEmailsAsync(int limit, CancellationToken cancellationToken);
    void Add(Notification notification);
}

public interface IEmailSender
{
    Task SendAsync(string toEmail, string toName, string subject, string body, CancellationToken cancellationToken);
}

public sealed record NotificationDto(
    Guid Id,
    string Channel,
    string? RecipientName,
    string? RecipientEmail,
    Guid? TargetUserId,
    string? TargetRole,
    string Subject,
    string Body,
    string EventType,
    string Status,
    int Attempts,
    string? LastError,
    DateTime CreatedAt,
    DateTime? SentAt,
    DateTime? ReadAt);

public sealed record UpsertContactCommand(Guid CustomerId, string FullName, string Phone, string? Email) : IRequest;

public sealed record NotifyCustomerCommand(Guid CustomerId, NotificationContent Content, string EventType, Guid SourceEventId) : IRequest;

public sealed record NotifyStaffCommand(Guid? TargetUserId, string? TargetRole, NotificationContent Content, string EventType, Guid SourceEventId)
    : IRequest;

public sealed record DispatchPendingEmailsCommand(int BatchSize) : IRequest<int>;

public sealed record MarkNotificationReadCommand(Guid NotificationId) : IRequest;

public sealed class NotificationHandlers(
    IContactRepository contacts,
    INotificationRepository notifications,
    IEmailSender email,
    ICurrentUser currentUser,
    IUnitOfWork unitOfWork,
    TimeProvider clock) :
    IRequestHandler<UpsertContactCommand>,
    IRequestHandler<NotifyCustomerCommand>,
    IRequestHandler<NotifyStaffCommand>,
    IRequestHandler<DispatchPendingEmailsCommand, int>,
    IRequestHandler<MarkNotificationReadCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task Handle(UpsertContactCommand command, CancellationToken cancellationToken)
    {
        var contact = await contacts.GetAsync(command.CustomerId, cancellationToken);
        if (contact is null)
        {
            contact = Contact.Create(command.CustomerId, Now);
            contacts.Add(contact);
        }

        contact.Update(command.FullName, command.Phone, command.Email, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(NotifyCustomerCommand command, CancellationToken cancellationToken)
    {
        var contact = await contacts.GetAsync(command.CustomerId, cancellationToken);
        notifications.Add(Notification.ForCustomer(command.CustomerId, contact, command.Content, command.EventType, command.SourceEventId, Now));
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(NotifyStaffCommand command, CancellationToken cancellationToken)
    {
        notifications.Add(Notification.ForStaff(
            command.TargetUserId, command.TargetRole, command.Content, command.EventType, command.SourceEventId, Now));
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> Handle(DispatchPendingEmailsCommand command, CancellationToken cancellationToken)
    {
        var pending = await notifications.ListPendingEmailsAsync(command.BatchSize, cancellationToken);
        foreach (var notification in pending)
        {
            try
            {
                await email.SendAsync(
                    notification.RecipientEmail ?? string.Empty, notification.RecipientName ?? string.Empty, notification.Subject,
                    notification.Body, cancellationToken);
                notification.MarkSent(Now);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                notification.MarkAttemptFailed(exception.Message);
            }
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return pending.Count;
    }

    public async Task Handle(MarkNotificationReadCommand command, CancellationToken cancellationToken)
    {
        var notification = await notifications.GetAsync(command.NotificationId, cancellationToken)
            ?? throw new NotFoundException("notification.not_found", "El aviso no existe.");

        var isRecipient = notification.TargetUserId == currentUser.UserId
            || (notification.TargetRole is { } role && currentUser.IsInRole(role));
        if (!isRecipient)
        {
            throw new ForbiddenException("notification.not_yours", "Este aviso no está dirigido a ti.");
        }

        notification.MarkRead(Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ListMyNotificationsQuery(PageRequest Page, Guid UserId, IReadOnlyList<string> Roles, bool UnreadOnly)
    : IRequest<PagedList<NotificationDto>>;

public sealed record ListSentNotificationsQuery(PageRequest Page, string? Channel, string? Status, Guid? CustomerId) : IRequest<PagedList<NotificationDto>>;
