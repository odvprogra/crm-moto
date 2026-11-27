using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public sealed record RegisterProspectCommand(string FullName, string Phone, string? Email, string? Interest) : IRequest<Guid>;

public sealed record RegisterCustomerCommand(string FullName, string DocumentId, string Phone, string? Email, string? Interest) : IRequest<Guid>;

public sealed record ConvertProspectCommand(Guid CustomerId, string DocumentId) : IRequest;

public sealed record UpdateCustomerContactCommand(Guid CustomerId, string FullName, string Phone, string? Email, string? Interest) : IRequest;

public sealed class RegisterProspectValidator : AbstractValidator<RegisterProspectCommand>
{
    public RegisterProspectValidator()
    {
        RuleFor(c => c.FullName).NotEmpty().MaximumLength(120).WithMessage("El nombre completo es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.Phone).NotEmpty().WithMessage("El teléfono es obligatorio.");
        RuleFor(c => c.Interest).MaximumLength(300).WithMessage("El interés admite hasta 300 caracteres.");
    }
}

public sealed class RegisterCustomerValidator : AbstractValidator<RegisterCustomerCommand>
{
    public RegisterCustomerValidator()
    {
        RuleFor(c => c.FullName).NotEmpty().MaximumLength(120).WithMessage("El nombre completo es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.DocumentId).NotEmpty().WithMessage("El documento (CI o NIT) es obligatorio.");
        RuleFor(c => c.Phone).NotEmpty().WithMessage("El teléfono es obligatorio.");
        RuleFor(c => c.Interest).MaximumLength(300).WithMessage("El interés admite hasta 300 caracteres.");
    }
}

public sealed class UpdateCustomerContactValidator : AbstractValidator<UpdateCustomerContactCommand>
{
    public UpdateCustomerContactValidator()
    {
        RuleFor(c => c.FullName).NotEmpty().MaximumLength(120).WithMessage("El nombre completo es obligatorio (máximo 120 caracteres).");
        RuleFor(c => c.Phone).NotEmpty().WithMessage("El teléfono es obligatorio.");
        RuleFor(c => c.Interest).MaximumLength(300).WithMessage("El interés admite hasta 300 caracteres.");
    }
}

public sealed class CustomerHandlers(ICustomerRepository customers, IUnitOfWork unitOfWork, TimeProvider clock) :
    IRequestHandler<RegisterProspectCommand, Guid>,
    IRequestHandler<RegisterCustomerCommand, Guid>,
    IRequestHandler<ConvertProspectCommand>,
    IRequestHandler<UpdateCustomerContactCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<Guid> Handle(RegisterProspectCommand command, CancellationToken cancellationToken)
    {
        var customer = Customer.RegisterProspect(command.FullName, command.Phone, Email.CreateOptional(command.Email), command.Interest, Now);
        customers.Add(customer);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return customer.Id;
    }

    public async Task<Guid> Handle(RegisterCustomerCommand command, CancellationToken cancellationToken)
    {
        var documentId = await UniqueDocumentAsync(command.DocumentId, cancellationToken);
        var customer = Customer.RegisterCustomer(
            command.FullName, documentId, command.Phone, Email.CreateOptional(command.Email), command.Interest, Now);
        customers.Add(customer);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return customer.Id;
    }

    public async Task Handle(ConvertProspectCommand command, CancellationToken cancellationToken)
    {
        var customer = await customers.GetAsync(command.CustomerId, cancellationToken) ?? throw SalesErrors.CustomerNotFound();
        customer.ConvertToCustomer(await UniqueDocumentAsync(command.DocumentId, cancellationToken), Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(UpdateCustomerContactCommand command, CancellationToken cancellationToken)
    {
        var customer = await customers.GetAsync(command.CustomerId, cancellationToken) ?? throw SalesErrors.CustomerNotFound();
        customer.UpdateContact(command.FullName, command.Phone, Email.CreateOptional(command.Email), command.Interest, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task<DocumentId> UniqueDocumentAsync(string value, CancellationToken cancellationToken)
    {
        var documentId = DocumentId.Create(value);
        if (await customers.DocumentExistsAsync(documentId, cancellationToken))
        {
            throw new ConflictException("customer.document_taken", "Ya existe un cliente con ese documento.");
        }
        return documentId;
    }
}

public sealed record ListCustomersQuery(PageRequest Page, string? Search, string? Type, string? Sort = null) : IRequest<PagedList<CustomerDto>>;

public sealed record GetCustomerQuery(Guid CustomerId) : IRequest<CustomerDto?>;

public sealed record GetCustomerHistoryQuery(Guid CustomerId) : IRequest<CustomerHistoryDto?>;

public sealed record FindDuplicateCustomersQuery(string? Phone, string? Email, Guid? ExcludeId = null) : IRequest<IReadOnlyList<CustomerDto>>;
