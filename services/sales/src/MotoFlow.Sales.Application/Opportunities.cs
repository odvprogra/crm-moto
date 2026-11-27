using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public sealed record OpenOpportunityCommand(Guid CustomerId, Guid? SellerId, OpportunityProfile Profile) : IRequest<Guid>;

public sealed record UpdateOpportunityCommand(Guid OpportunityId, OpportunityProfile Profile) : IRequest;

public sealed record MoveOpportunityCommand(Guid OpportunityId, OpportunityStage Stage) : IRequest;

public sealed record LogActivityCommand(
    Guid OpportunityId, ActivityType Type, string Notes, DateTime? OccurredAt, bool CompleteNextAction = false) : IRequest;

public sealed record ScheduleNextActionCommand(Guid OpportunityId, DateTime DueAt, string Note) : IRequest;

public sealed record ClearNextActionCommand(Guid OpportunityId) : IRequest;

public sealed record DispatchDueFollowUpsCommand : IRequest<int>;

public sealed record ReassignOpportunityCommand(Guid OpportunityId, Guid SellerId) : IRequest;

public sealed record LoseOpportunityCommand(
    Guid OpportunityId, string Reason, LostReasonCode ReasonCode = LostReasonCode.Other) : IRequest;

internal sealed class OpportunityProfileValidator : AbstractValidator<OpportunityProfile>
{
    public OpportunityProfileValidator()
    {
        RuleFor(p => p.Source).IsInEnum().WithMessage("El canal de origen no es válido.");
        RuleFor(p => p.PaymentPreference).IsInEnum().WithMessage("La forma de pago preferida no es válida.");
        RuleFor(p => p.Interest).NotEmpty().MaximumLength(200).WithMessage("Indica qué moto le interesa al cliente (máximo 200 caracteres).");
        RuleFor(p => p.Budget).GreaterThanOrEqualTo(0).When(p => p.Budget is not null).WithMessage("El presupuesto no puede ser negativo.");
    }
}

public sealed class OpenOpportunityValidator : AbstractValidator<OpenOpportunityCommand>
{
    public OpenOpportunityValidator()
    {
        RuleFor(c => c.CustomerId).NotEmpty().WithMessage("Indica el cliente.");
        RuleFor(c => c.Profile).SetValidator(new OpportunityProfileValidator());
    }
}

public sealed class UpdateOpportunityValidator : AbstractValidator<UpdateOpportunityCommand>
{
    public UpdateOpportunityValidator() => RuleFor(c => c.Profile).SetValidator(new OpportunityProfileValidator());
}

public sealed class MoveOpportunityValidator : AbstractValidator<MoveOpportunityCommand>
{
    public MoveOpportunityValidator() => RuleFor(c => c.Stage).IsInEnum().WithMessage("La etapa no es válida.");
}

public sealed class LogActivityValidator : AbstractValidator<LogActivityCommand>
{
    public LogActivityValidator()
    {
        RuleFor(c => c.Type).IsInEnum().WithMessage("El tipo de actividad no es válido.");
        RuleFor(c => c.Notes).NotEmpty().MaximumLength(500).WithMessage("Describe la actividad (máximo 500 caracteres).");
    }
}

public sealed class ScheduleNextActionValidator : AbstractValidator<ScheduleNextActionCommand>
{
    public ScheduleNextActionValidator() =>
        RuleFor(c => c.Note).NotEmpty().MaximumLength(300).WithMessage("Describe el siguiente paso (máximo 300 caracteres).");
}

public sealed class ReassignOpportunityValidator : AbstractValidator<ReassignOpportunityCommand>
{
    public ReassignOpportunityValidator() => RuleFor(c => c.SellerId).NotEmpty().WithMessage("Indica el vendedor.");
}

public sealed class LoseOpportunityValidator : AbstractValidator<LoseOpportunityCommand>
{
    public LoseOpportunityValidator()
    {
        RuleFor(c => c.ReasonCode).IsInEnum().WithMessage("El motivo de pérdida no es válido.");
        RuleFor(c => c.Reason).NotEmpty().MaximumLength(300).WithMessage("Indica por qué se perdió la oportunidad (máximo 300 caracteres).");
    }
}

public sealed class OpportunityHandlers(
    ICustomerRepository customers,
    IOpportunityRepository opportunities,
    SellerResolver sellers,
    IUnitOfWork unitOfWork,
    TimeProvider clock) :
    IRequestHandler<OpenOpportunityCommand, Guid>,
    IRequestHandler<UpdateOpportunityCommand>,
    IRequestHandler<MoveOpportunityCommand>,
    IRequestHandler<LogActivityCommand>,
    IRequestHandler<ScheduleNextActionCommand>,
    IRequestHandler<ClearNextActionCommand>,
    IRequestHandler<DispatchDueFollowUpsCommand, int>,
    IRequestHandler<ReassignOpportunityCommand>,
    IRequestHandler<LoseOpportunityCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<Guid> Handle(OpenOpportunityCommand command, CancellationToken cancellationToken)
    {
        var customer = await customers.GetAsync(command.CustomerId, cancellationToken) ?? throw SalesErrors.CustomerNotFound();
        var seller = await sellers.ResolveAsync(command.SellerId, cancellationToken);
        var opportunity = Opportunity.Open(
            await opportunities.NextNumberAsync(cancellationToken), customer, seller, command.Profile, sellers.CurrentUserId, Now);
        opportunities.Add(opportunity);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return opportunity.Id;
    }

    public Task Handle(UpdateOpportunityCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.UpdateProfile(command.Profile, Now);
        }, cancellationToken);

    public Task Handle(MoveOpportunityCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.MoveTo(command.Stage, Now);
        }, cancellationToken);

    public Task Handle(LogActivityCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.LogActivity(command.Type, command.Notes, command.OccurredAt, sellers.CurrentUser, Now, command.CompleteNextAction);
        }, cancellationToken);

    public Task Handle(ScheduleNextActionCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.ScheduleNextAction(command.DueAt, command.Note, Now);
        }, cancellationToken);

    public Task Handle(ClearNextActionCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.ClearNextAction(Now);
        }, cancellationToken);

    public async Task<int> Handle(DispatchDueFollowUpsCommand command, CancellationToken cancellationToken)
    {
        var due = await opportunities.ListDueFollowUpsAsync(Now, cancellationToken);
        var count = due.Count(o => o.RemindFollowUpIfDue(Now));
        if (count > 0)
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        return count;
    }

    public async Task Handle(ReassignOpportunityCommand command, CancellationToken cancellationToken)
    {
        var opportunity = await opportunities.GetAsync(command.OpportunityId, cancellationToken) ?? throw SalesErrors.OpportunityNotFound();
        opportunity.ReassignSeller(await sellers.ResolveAsync(command.SellerId, cancellationToken), sellers.CurrentUserId, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(LoseOpportunityCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.OpportunityId, o =>
        {
            sellers.EnsureCanManage(o.Seller.Id);
            o.MarkLost(command.Reason, Now, command.ReasonCode);
        }, cancellationToken);

    private async Task ChangeAsync(Guid opportunityId, Action<Opportunity> change, CancellationToken cancellationToken)
    {
        var opportunity = await opportunities.GetAsync(opportunityId, cancellationToken) ?? throw SalesErrors.OpportunityNotFound();
        change(opportunity);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed class MarkOpportunityQuotedWhenQuotationCreated(IOpportunityRepository opportunities, TimeProvider clock)
    : DomainEventHandler<QuotationCreatedDomainEvent>
{
    protected override async Task OnHandleAsync(QuotationCreatedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        if (domainEvent.OpportunityId is { } opportunityId && await opportunities.GetAsync(opportunityId, cancellationToken) is { } opportunity)
        {
            opportunity.RecordQuotation(clock.GetUtcNow().UtcDateTime);
        }
    }
}

public sealed class MarkOpportunityWonWhenSaleConfirmed(IOpportunityRepository opportunities, TimeProvider clock)
    : DomainEventHandler<SaleConfirmedDomainEvent>
{
    protected override async Task OnHandleAsync(SaleConfirmedDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        if (domainEvent.OpportunityId is { } opportunityId && await opportunities.GetAsync(opportunityId, cancellationToken) is { } opportunity)
        {
            opportunity.MarkWon(domainEvent.SaleId, clock.GetUtcNow().UtcDateTime);
        }
    }
}

public sealed class ReopenOpportunityWhenSaleCancelled(IOpportunityRepository opportunities, TimeProvider clock)
    : DomainEventHandler<SaleCancelledDomainEvent>
{
    protected override async Task OnHandleAsync(SaleCancelledDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        if (domainEvent.OpportunityId is { } opportunityId && await opportunities.GetAsync(opportunityId, cancellationToken) is { } opportunity)
        {
            opportunity.ReopenAfterSaleCancelled(domainEvent.SaleId, clock.GetUtcNow().UtcDateTime);
        }
    }
}

public sealed record OpportunityFilter(
    string? Stage,
    Guid? SellerId,
    Guid? CustomerId,
    bool OpenOnly,
    string? Search,
    int? StaleDays = null,
    bool DueFollowUpOnly = false);

public sealed record ListOpportunitiesQuery(PageRequest Page, OpportunityFilter Filter) : IRequest<PagedList<OpportunitySummaryDto>>;

public sealed record GetOpportunityQuery(Guid OpportunityId) : IRequest<OpportunityDto?>;

public sealed record GetPipelineQuery(Guid? SellerId) : IRequest<IReadOnlyList<PipelineStageDto>>;

public sealed record GetLostReasonsSummaryQuery(Guid? SellerId, DateTime? From, DateTime? To) : IRequest<IReadOnlyList<LostReasonSummaryDto>>;

public sealed record GetLeadSourcesSummaryQuery(Guid? SellerId, DateTime? From, DateTime? To) : IRequest<IReadOnlyList<LeadSourceSummaryDto>>;
