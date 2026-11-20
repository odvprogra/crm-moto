using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Identity.Domain;

namespace MotoFlow.Identity.Tests;

public sealed class UserTests
{
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Registering_a_user_normalizes_the_email_and_announces_it()
    {
        var user = User.Register("Ana Rojas", Email.Create("  Ana@MotoFlow.Local "), "hash", [UserRoles.Sales], Now);

        Assert.Equal("ana@motoflow.local", user.Email.Value);
        Assert.True(user.IsActive);
        var registered = Assert.IsType<UserRegisteredDomainEvent>(Assert.Single(user.DomainEvents));
        Assert.Equal([UserRoles.Sales], registered.Roles);
    }

    [Fact]
    public void A_user_needs_at_least_one_known_role()
    {
        var exception = Assert.Throws<DomainException>(() =>
            User.Register("Ana Rojas", Email.Create("ana@motoflow.local"), "hash", ["Owner"], Now));

        Assert.Equal("user.invalid_roles", exception.Code);
    }

    [Fact]
    public void An_invalid_email_is_rejected()
    {
        var exception = Assert.Throws<DomainException>(() => Email.Create("not-an-email"));

        Assert.Equal("user.invalid_email", exception.Code);
    }

    [Fact]
    public void Changing_the_password_replaces_the_hash_and_announces_it()
    {
        var user = User.Register("Ana Rojas", Email.Create("ana@motoflow.local"), "hash", [UserRoles.Sales], Now);

        user.ChangePassword("new-hash");

        Assert.Equal("new-hash", user.PasswordHash);
        Assert.Contains(user.DomainEvents, e => e is UserPasswordChangedDomainEvent);
    }

    [Fact]
    public void A_deactivated_user_cannot_change_the_password()
    {
        var user = User.Register("Ana Rojas", Email.Create("ana@motoflow.local"), "hash", [UserRoles.Sales], Now);
        user.Deactivate();

        Assert.Equal("user.inactive", Assert.Throws<DomainException>(() => user.ChangePassword("new-hash")).Code);
        Assert.Equal("hash", user.PasswordHash);
    }

    [Fact]
    public void A_deactivated_user_cannot_log_in_or_change_roles()
    {
        var user = User.Register("Jorge Vargas", Email.Create("tecnico@motoflow.local"), "hash", [UserRoles.Technician], Now);
        user.Deactivate();

        Assert.Equal("user.inactive", Assert.Throws<DomainException>(() => user.RecordLogin(Now)).Code);
        Assert.Equal("user.inactive", Assert.Throws<DomainException>(() => user.ChangeRoles([UserRoles.Admin])).Code);
        Assert.Contains(user.DomainEvents, e => e is UserDeactivatedDomainEvent);
    }
}
