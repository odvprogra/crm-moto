using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Contracts.Workshop;
using MotoFlow.Notifications.Application;
using MotoFlow.Notifications.Domain;

namespace MotoFlow.Notifications.Tests;

public sealed class NotificationTests
{
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);
    private static readonly NotificationContent Content = new("Asunto", "Mensaje");

    [Fact]
    public void An_email_to_a_customer_without_email_is_skipped()
    {
        var contact = Contact.Create(Guid.NewGuid(), Now);
        contact.Update("Marco Ruiz", "70011122", null, Now);

        var notification = Notification.ForCustomer(contact.Id, contact, Content, "SaleConfirmed", Guid.NewGuid(), Now);

        Assert.Equal(NotificationStatus.Skipped, notification.Status);
        Assert.Equal("El cliente no tiene correo registrado.", notification.LastError);
    }

    [Fact]
    public void An_email_is_marked_failed_after_three_attempts()
    {
        var contact = Contact.Create(Guid.NewGuid(), Now);
        contact.Update("Lucía Rocha", "70011122", "lucia@mail.com", Now);
        var notification = Notification.ForCustomer(contact.Id, contact, Content, "SaleConfirmed", Guid.NewGuid(), Now);

        notification.MarkAttemptFailed("SMTP caído");
        notification.MarkAttemptFailed("SMTP caído");
        Assert.Equal(NotificationStatus.Pending, notification.Status);

        notification.MarkAttemptFailed("SMTP caído");
        Assert.Equal(NotificationStatus.Failed, notification.Status);
    }

    [Fact]
    public void A_staff_notice_needs_a_user_or_a_role()
    {
        var exception = Assert.Throws<DomainException>(() => Notification.ForStaff(null, null, Content, "LowStockDetected", Guid.NewGuid(), Now));

        Assert.Equal("notification.recipient_required", exception.Code);
    }

    [Theory]
    [InlineData("in_progress", true)]
    [InlineData("waiting_for_parts", true)]
    [InlineData("ready", false)]
    [InlineData("delivered", false)]
    public void Only_intermediate_status_changes_produce_an_email(string status, bool expected)
    {
        var change = new ServiceOrderStatusChanged(Guid.NewGuid(), "OS-000001", Guid.NewGuid(), "Kawasaki Ninja 400 2026", "diagnosis", status);

        Assert.Equal(expected, NotificationTemplates.For(change) is not null);
    }
}
