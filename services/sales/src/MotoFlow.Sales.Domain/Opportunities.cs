using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public enum OpportunityStage
{
    New,
    Contacted,
    Qualified,
    TestDrive,
    Quoted,
    Negotiation,
    Won,
    Lost,
}

public enum LeadSource
{
    WalkIn,
    Phone,
    Whatsapp,
    SocialMedia,
    Website,
    Referral,
    Event,
    Other,
}

public enum PaymentPreference
{
    Undecided,
    Cash,
    Financing,
}

public enum ActivityType
{
    Call,
    Whatsapp,
    Email,
    Visit,
    TestDrive,
    Note,
}

public enum LostReasonCode
{
    Price,
    FinancingRejected,
    BoughtCompetitor,
    NoResponse,
    NoStock,
    Other,
}

public sealed record OpportunityProfile(LeadSource Source, string Interest, decimal? Budget, PaymentPreference PaymentPreference);

public sealed record OpportunityOpenedDomainEvent(
    Guid OpportunityId, string Number, Guid CustomerId, string CustomerName, SellerRef Seller, Guid OpenedById) : DomainEvent;

public sealed record OpportunityStageChangedDomainEvent(Guid OpportunityId, OpportunityStage From, OpportunityStage To) : DomainEvent;

public sealed record OpportunityActivityLoggedDomainEvent(Guid OpportunityId, Guid ActivityId, ActivityType Type) : DomainEvent;

public sealed record OpportunitySellerReassignedDomainEvent(
    Guid OpportunityId, string Number, string CustomerName, SellerRef Previous, SellerRef Seller, Guid ReassignedById) : DomainEvent;

public sealed record OpportunityWonDomainEvent(Guid OpportunityId, Guid SaleId) : DomainEvent;

public sealed record OpportunityLostDomainEvent(Guid OpportunityId, string Reason, LostReasonCode ReasonCode) : DomainEvent;

public sealed record OpportunityNextActionScheduledDomainEvent(Guid OpportunityId, DateTime DueAt, string Note) : DomainEvent;

public sealed record OpportunityFollowUpDueDomainEvent(
    Guid OpportunityId, string Number, Guid CustomerId, string CustomerName, string Note, DateTime DueAt, SellerRef Seller) : DomainEvent;

public sealed class OpportunityActivity : Entity
{
    private OpportunityActivity()
    {
    }

    internal OpportunityActivity(Guid opportunityId, ActivityType type, string notes, DateTime occurredAt, SellerRef author, DateTime now)
    {
        OpportunityId = opportunityId;
        Type = type;
        Notes = notes;
        OccurredAt = occurredAt;
        AuthorId = author.Id;
        AuthorName = author.Name;
        CreatedAt = now;
    }

    public Guid OpportunityId { get; private set; }
    public ActivityType Type { get; private set; }
    public string Notes { get; private set; } = string.Empty;
    public DateTime OccurredAt { get; private set; }
    public Guid AuthorId { get; private set; }
    public string AuthorName { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }
}

public sealed class Opportunity : AggregateRoot
{
    private static readonly TimeSpan ClockTolerance = TimeSpan.FromMinutes(5);
    private readonly List<OpportunityActivity> _activities = [];

    private Opportunity()
    {
    }

    public string Number { get; private set; } = string.Empty;
    public Guid CustomerId { get; private set; }
    public string CustomerName { get; private set; } = string.Empty;
    public SellerRef Seller { get; private set; } = null!;
    public LeadSource Source { get; private set; }
    public string Interest { get; private set; } = string.Empty;
    public decimal? Budget { get; private set; }
    public PaymentPreference PaymentPreference { get; private set; }
    public OpportunityStage Stage { get; private set; }
    public DateTime? QuotedAt { get; private set; }
    public DateTime? FirstActivityAt { get; private set; }
    public DateTime? NextActionAt { get; private set; }
    public string? NextActionNote { get; private set; }
    public DateTime? NextActionRemindedAt { get; private set; }
    public Guid? SaleId { get; private set; }
    public LostReasonCode? LostReasonCode { get; private set; }
    public string? LostReason { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }
    public IReadOnlyCollection<OpportunityActivity> Activities => _activities;

    public bool IsOpen => Stage is not (OpportunityStage.Won or OpportunityStage.Lost);

    public static Opportunity Open(string number, Customer customer, SellerRef seller, OpportunityProfile profile, Guid openedById, DateTime now)
    {
        var opportunity = new Opportunity
        {
            Number = number,
            CustomerId = customer.Id,
            CustomerName = customer.FullName,
            Seller = seller,
            Stage = OpportunityStage.New,
            CreatedAt = now,
        };
        opportunity.ApplyProfile(profile, now);
        opportunity.Raise(new OpportunityOpenedDomainEvent(
            opportunity.Id, number, customer.Id, customer.FullName, seller, openedById));
        return opportunity;
    }

    public void UpdateProfile(OpportunityProfile profile, DateTime now)
    {
        EnsureOpen();
        ApplyProfile(profile, now);
    }

    public void MoveTo(OpportunityStage stage, DateTime now)
    {
        EnsureOpen();
        if (stage is OpportunityStage.Quoted or OpportunityStage.Won or OpportunityStage.Lost)
        {
            throw new DomainException(
                "opportunity.stage_not_manual",
                "Esa etapa no se elige a mano: se cotiza creando una cotización, se gana confirmando la venta y se pierde indicando el motivo.");
        }

        if (stage == OpportunityStage.Negotiation && QuotedAt is null)
        {
            throw new DomainException("opportunity.quotation_required", "Crea al menos una cotización antes de pasar a negociación.");
        }

        if (QuotedAt is not null && stage < OpportunityStage.Quoted)
        {
            throw new DomainException("opportunity.already_quoted", "La oportunidad ya fue cotizada; solo puede pasar a negociación.");
        }

        ChangeStage(stage, now);
    }

    public OpportunityActivity LogActivity(
        ActivityType type, string notes, DateTime? occurredAt, SellerRef author, DateTime now, bool completeNextAction = false)
    {
        EnsureOpen();
        var when = occurredAt ?? now;
        if (when > now.Add(ClockTolerance))
        {
            throw new DomainException("opportunity.activity_in_future", "La actividad no puede tener una fecha futura.");
        }

        var activity = new OpportunityActivity(
            Id, type, Guard.Required(notes, "opportunity.activity_notes_required", "Describe la actividad."), when, author, now);
        _activities.Add(activity);
        FirstActivityAt ??= when;
        if (completeNextAction)
        {
            NextActionAt = null;
            NextActionNote = null;
            NextActionRemindedAt = null;
        }
        UpdatedAt = now;
        Raise(new OpportunityActivityLoggedDomainEvent(Id, activity.Id, type));

        if (type == ActivityType.TestDrive && Stage < OpportunityStage.TestDrive)
        {
            ChangeStage(OpportunityStage.TestDrive, now);
        }
        else if (type != ActivityType.Note && Stage == OpportunityStage.New)
        {
            ChangeStage(OpportunityStage.Contacted, now);
        }

        return activity;
    }

    public void ScheduleNextAction(DateTime dueAt, string note, DateTime now)
    {
        EnsureOpen();
        if (dueAt < now.Subtract(ClockTolerance))
        {
            throw new DomainException("opportunity.next_action_in_past", "La próxima acción no puede programarse en el pasado.");
        }

        NextActionAt = dueAt;
        NextActionNote = Guard.Required(note, "opportunity.next_action_note_required", "Describe cuál es el siguiente paso.");
        NextActionRemindedAt = null;
        UpdatedAt = now;
        Raise(new OpportunityNextActionScheduledDomainEvent(Id, dueAt, NextActionNote));
    }

    public void ClearNextAction(DateTime now)
    {
        EnsureOpen();
        NextActionAt = null;
        NextActionNote = null;
        NextActionRemindedAt = null;
        UpdatedAt = now;
    }

    public bool RemindFollowUpIfDue(DateTime now)
    {
        if (!IsOpen || NextActionAt is not { } due || due > now || NextActionRemindedAt is not null)
        {
            return false;
        }

        NextActionRemindedAt = now;
        Raise(new OpportunityFollowUpDueDomainEvent(
            Id, Number, CustomerId, CustomerName, NextActionNote ?? string.Empty, due, Seller));
        return true;
    }

    public void RecordQuotation(DateTime now)
    {
        EnsureOpen();
        QuotedAt ??= now;
        if (Stage < OpportunityStage.Quoted)
        {
            ChangeStage(OpportunityStage.Quoted, now);
        }
    }

    public void ReassignSeller(SellerRef seller, Guid reassignedById, DateTime now)
    {
        EnsureOpen();
        if (Seller.Id == seller.Id)
        {
            return;
        }

        var previous = Seller;
        Seller = seller;
        UpdatedAt = now;
        Raise(new OpportunitySellerReassignedDomainEvent(Id, Number, CustomerName, previous, seller, reassignedById));
    }

    public void MarkWon(Guid saleId, DateTime now)
    {
        if (Stage == OpportunityStage.Won && SaleId == saleId)
        {
            return;
        }

        EnsureOpen();
        var from = Stage;
        Stage = OpportunityStage.Won;
        SaleId = saleId;
        LostReasonCode = null;
        LostReason = null;
        NextActionAt = null;
        NextActionNote = null;
        NextActionRemindedAt = null;
        ClosedAt = now;
        UpdatedAt = now;
        Raise(new OpportunityStageChangedDomainEvent(Id, from, Stage));
        Raise(new OpportunityWonDomainEvent(Id, saleId));
    }

    public void ReopenAfterSaleCancelled(Guid saleId, DateTime now)
    {
        if (Stage != OpportunityStage.Won || SaleId != saleId)
        {
            return;
        }

        SaleId = null;
        ClosedAt = null;
        ChangeStage(OpportunityStage.Negotiation, now);
    }

    public void MarkLost(string reason, DateTime now, LostReasonCode reasonCode = Domain.LostReasonCode.Other)
    {
        EnsureOpen();
        LostReasonCode = reasonCode;
        LostReason = Guard.Required(reason, "opportunity.lost_reason_required", "Indica por qué se perdió la oportunidad.");
        NextActionAt = null;
        NextActionNote = null;
        NextActionRemindedAt = null;
        ClosedAt = now;
        ChangeStage(OpportunityStage.Lost, now);
        Raise(new OpportunityLostDomainEvent(Id, LostReason, reasonCode));
    }

    private void ApplyProfile(OpportunityProfile profile, DateTime now)
    {
        if (profile.Budget is < 0)
        {
            throw new DomainException("opportunity.invalid_budget", "El presupuesto no puede ser negativo.");
        }

        Source = profile.Source;
        Interest = Guard.Required(profile.Interest, "opportunity.interest_required", "Indica qué moto le interesa al cliente.");
        Budget = profile.Budget is { } budget ? decimal.Round(budget, 2) : null;
        PaymentPreference = profile.PaymentPreference;
        UpdatedAt = now;
    }

    private void ChangeStage(OpportunityStage stage, DateTime now)
    {
        if (Stage == stage)
        {
            return;
        }

        var from = Stage;
        Stage = stage;
        UpdatedAt = now;
        Raise(new OpportunityStageChangedDomainEvent(Id, from, stage));
    }

    private void EnsureOpen()
    {
        if (!IsOpen)
        {
            throw new DomainException("opportunity.closed", "La oportunidad ya se ganó o se perdió; no se puede modificar.");
        }
    }
}
