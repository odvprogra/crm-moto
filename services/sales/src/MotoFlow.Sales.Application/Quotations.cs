using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public sealed record CreateQuotationCommand(
    Guid CustomerId,
    Guid UnitId,
    IReadOnlyList<QuotationItemDraft> Items,
    DiscountType DiscountType,
    decimal DiscountValue,
    Guid? OpportunityId = null,
    Guid? SellerId = null) : IRequest<Guid>;

public sealed class CreateQuotationValidator : AbstractValidator<CreateQuotationCommand>
{
    public CreateQuotationValidator()
    {
        RuleFor(c => c.CustomerId).NotEmpty().WithMessage("Indica el cliente.");
        RuleFor(c => c.UnitId).NotEmpty().WithMessage("Indica la unidad a cotizar.");
        RuleForEach(c => c.Items).ChildRules(item =>
        {
            item.RuleFor(i => i.Description).NotEmpty().MaximumLength(120).WithMessage("Cada ítem necesita una descripción.");
            item.RuleFor(i => i.Quantity).GreaterThan(0).WithMessage("La cantidad debe ser mayor a cero.");
            item.RuleFor(i => i.UnitPrice).GreaterThanOrEqualTo(0).WithMessage("El precio no puede ser negativo.");
        });
    }
}

public sealed class CreateQuotationHandler(
    ICustomerRepository customers,
    IQuotationRepository quotations,
    IOpportunityRepository opportunities,
    SellerResolver sellers,
    IMotorcycleCatalog catalog,
    IUnitOfWork unitOfWork,
    SalesSettings settings,
    TimeProvider clock) : IRequestHandler<CreateQuotationCommand, Guid>
{
    public async Task<Guid> Handle(CreateQuotationCommand command, CancellationToken cancellationToken)
    {
        var customer = await customers.GetAsync(command.CustomerId, cancellationToken) ?? throw SalesErrors.CustomerNotFound();
        var unit = await catalog.GetUnitAsync(command.UnitId, cancellationToken)
            ?? throw new NotFoundException("motorcycle.not_found", "La unidad no existe en el catálogo.");
        var opportunity = command.OpportunityId is { } opportunityId
            ? await opportunities.GetAsync(opportunityId, cancellationToken) ?? throw SalesErrors.OpportunityNotFound()
            : null;
        if (opportunity is not null)
        {
            sellers.EnsureCanManage(opportunity.Seller.Id);
        }
        var seller = opportunity?.Seller ?? await sellers.ResolveAsync(command.SellerId, cancellationToken);

        var quotation = Quotation.Create(
            await quotations.NextNumberAsync(cancellationToken),
            customer,
            seller,
            opportunity,
            new UnitSnapshot(unit.Id, unit.Identifier, unit.Description, unit.Color, unit.Price),
            unit.IsAvailable,
            command.Items,
            Discount.From(command.DiscountType, command.DiscountValue),
            clock.GetUtcNow().UtcDateTime,
            settings.QuotationValidityDays);

        quotations.Add(quotation);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return quotation.Id;
    }
}

public sealed record SendQuotationCommand(Guid QuotationId) : IRequest;

public sealed record AcceptQuotationCommand(Guid QuotationId) : IRequest;

public sealed record RejectQuotationCommand(Guid QuotationId) : IRequest;

public sealed record ExpireDueQuotationsCommand : IRequest<int>;

public sealed class QuotationHandlers(IQuotationRepository quotations, SellerResolver sellers, IUnitOfWork unitOfWork, TimeProvider clock) :
    IRequestHandler<SendQuotationCommand>,
    IRequestHandler<AcceptQuotationCommand>,
    IRequestHandler<RejectQuotationCommand>,
    IRequestHandler<ExpireDueQuotationsCommand, int>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public Task Handle(SendQuotationCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.QuotationId, quotation =>
        {
            sellers.EnsureCanManage(quotation.Seller.Id);
            quotation.Send(Now);
        }, cancellationToken);

    public Task Handle(AcceptQuotationCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.QuotationId, quotation =>
        {
            sellers.EnsureCanManage(quotation.Seller.Id);
            quotation.Accept(Now);
        }, cancellationToken);

    public Task Handle(RejectQuotationCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.QuotationId, quotation =>
        {
            sellers.EnsureCanManage(quotation.Seller.Id);
            quotation.Reject(Now);
        }, cancellationToken);

    public async Task<int> Handle(ExpireDueQuotationsCommand command, CancellationToken cancellationToken)
    {
        var due = await quotations.ListOpenPastValidityAsync(Now, cancellationToken);
        var expired = due.Count(quotation => quotation.ExpireIfDue(Now));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return expired;
    }

    private async Task ChangeAsync(Guid quotationId, Action<Quotation> change, CancellationToken cancellationToken)
    {
        var quotation = await quotations.GetAsync(quotationId, cancellationToken) ?? throw SalesErrors.QuotationNotFound();
        change(quotation);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed class ReserveUnitWhenQuotationAccepted(
    IQuotationRepository quotations,
    IReservationRepository reservations,
    TimeProvider clock) : DomainEventHandler<QuotationAcceptedDomainEvent>
{
    protected override async Task OnHandleAsync(QuotationAcceptedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        var quotation = await quotations.GetAsync(domainEvent.QuotationId, cancellationToken) ?? throw SalesErrors.QuotationNotFound();
        var reservation = Reservation.Request(quotation, clock.GetUtcNow().UtcDateTime);
        reservations.Add(reservation);
        quotation.AttachReservation(reservation.Id);
    }
}

public sealed record QuotationFilter(string? Status, Guid? CustomerId, string? Search, Guid? SellerId = null, Guid? OpportunityId = null);

public sealed record ListQuotationsQuery(PageRequest Page, QuotationFilter Filter) : IRequest<PagedList<QuotationSummaryDto>>;

public sealed record GetQuotationQuery(Guid QuotationId) : IRequest<QuotationDto?>;
