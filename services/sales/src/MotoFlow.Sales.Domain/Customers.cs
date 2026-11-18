using System.Text.RegularExpressions;
using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public enum CustomerType
{
    Prospect,
    Customer,
}

public sealed partial record Email
{
    private Email(string value) => Value = value;

    public string Value { get; }

    public static Email? CreateOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : Create(value);

    public static Email Create(string value)
    {
        var normalized = value.Trim().ToLowerInvariant();
        if (normalized.Length > 160 || !Pattern().IsMatch(normalized))
        {
            throw new DomainException("customer.invalid_email", "El correo electrónico no es válido.");
        }
        return new Email(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex Pattern();
}

public sealed partial record DocumentId
{
    private DocumentId(string value) => Value = value;

    public string Value { get; }

    public static DocumentId Create(string? value)
    {
        var normalized = value?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Pattern().IsMatch(normalized))
        {
            throw new DomainException("customer.invalid_document", "El documento (CI o NIT) debe tener entre 5 y 20 caracteres.");
        }
        return new DocumentId(normalized);
    }

    public override string ToString() => Value;

    [GeneratedRegex("^[A-Z0-9-]{5,20}$")]
    private static partial Regex Pattern();
}

public sealed record ProspectRegisteredDomainEvent(Guid CustomerId, string FullName, string Phone, string? Email) : DomainEvent;

public sealed record CustomerRegisteredDomainEvent(Guid CustomerId, string FullName, string DocumentId, string Phone, string? Email) : DomainEvent;

public sealed record CustomerContactUpdatedDomainEvent(Guid CustomerId, string FullName, string Phone, string? Email) : DomainEvent;

public sealed partial class Customer : AggregateRoot
{
    private Customer()
    {
    }

    public CustomerType Type { get; private set; }
    public string FullName { get; private set; } = string.Empty;
    public DocumentId? DocumentId { get; private set; }
    public string Phone { get; private set; } = string.Empty;
    public Email? Email { get; private set; }
    public string? Interest { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public static Customer RegisterProspect(string fullName, string phone, Email? email, string? interest, DateTime now)
    {
        var customer = New(CustomerType.Prospect, fullName, phone, email, interest, now);
        customer.Raise(new ProspectRegisteredDomainEvent(customer.Id, customer.FullName, customer.Phone, email?.Value));
        return customer;
    }

    public static Customer RegisterCustomer(string fullName, DocumentId documentId, string phone, Email? email, string? interest, DateTime now)
    {
        var customer = New(CustomerType.Customer, fullName, phone, email, interest, now);
        customer.DocumentId = documentId;
        customer.RaiseCustomerRegistered();
        return customer;
    }

    public void ConvertToCustomer(DocumentId documentId, DateTime now)
    {
        if (Type == CustomerType.Customer)
        {
            throw new DomainException("customer.already_customer", "La persona ya es cliente.");
        }

        Type = CustomerType.Customer;
        DocumentId = documentId;
        UpdatedAt = now;
        RaiseCustomerRegistered();
    }

    public void UpdateContact(string fullName, string phone, Email? email, string? interest, DateTime now)
    {
        FullName = ValidName(fullName);
        Phone = ValidPhone(phone);
        Email = email;
        Interest = Guard.Optional(interest);
        UpdatedAt = now;
        Raise(new CustomerContactUpdatedDomainEvent(Id, FullName, Phone, Email?.Value));
    }

    private void RaiseCustomerRegistered() =>
        Raise(new CustomerRegisteredDomainEvent(Id, FullName, DocumentId?.Value ?? string.Empty, Phone, Email?.Value));

    private static Customer New(CustomerType type, string fullName, string phone, Email? email, string? interest, DateTime now) => new()
    {
        Type = type,
        FullName = ValidName(fullName),
        Phone = ValidPhone(phone),
        Email = email,
        Interest = Guard.Optional(interest),
        CreatedAt = now,
        UpdatedAt = now,
    };

    private static string ValidName(string fullName) =>
        Guard.Required(fullName, "customer.full_name_required", "El nombre completo es obligatorio.");

    private static string ValidPhone(string phone)
    {
        var normalized = phone?.Trim() ?? string.Empty;
        if (!PhonePattern().IsMatch(normalized))
        {
            throw new DomainException("customer.invalid_phone", "El teléfono debe tener entre 7 y 15 dígitos.");
        }
        return normalized;
    }

    [GeneratedRegex(@"^\+?[0-9]{7,15}$")]
    private static partial Regex PhonePattern();
}
