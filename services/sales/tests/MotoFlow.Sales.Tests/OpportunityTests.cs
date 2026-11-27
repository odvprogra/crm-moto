using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Tests;

public sealed class OpportunityTests
{
    private static readonly DateTime Now = new(2026, 11, 23, 15, 0, 0, DateTimeKind.Utc);
    private static readonly UnitSnapshot Unit = new(Guid.NewGuid(), "MH3RH13MT03000110", "Yamaha MT-03 Estándar 2026", "Azul", 45500m);
    private static readonly SimulatedPayment Approved = new(PaymentMethod.Transfer, "TRF-77", true, "OK");
    private static readonly SellerRef Ana = SellerRef.Create(Guid.NewGuid(), "Ana Rojas");
    private static readonly SellerRef Luis = SellerRef.Create(Guid.NewGuid(), "Luis Vaca");
    private static readonly OpportunityProfile Profile = new(LeadSource.Whatsapp, "Yamaha MT-03 azul", 45000m, PaymentPreference.Cash);

    private static Customer NewCustomer() =>
        Customer.RegisterCustomer("Lucía Pardo", DocumentId.Create("4455667"), "71234567", Email.Create("lucia@mail.com"), null, Now);

    private static Opportunity NewOpportunity(Customer customer) => Opportunity.Open("OPO-000001", customer, Ana, Profile, Ana.Id, Now);

    private static Quotation QuoteFrom(Opportunity opportunity, Customer customer)
    {
        var quotation = Quotation.Create("COT-000001", customer, Luis, opportunity, Unit, true, [], new NoDiscount(), Now, 7);
        opportunity.RecordQuotation(Now);
        return quotation;
    }

    [Fact]
    public void A_new_opportunity_starts_in_the_new_stage_with_its_seller()
    {
        var opportunity = NewOpportunity(NewCustomer());

        Assert.Equal(OpportunityStage.New, opportunity.Stage);
        Assert.Equal(Ana, opportunity.Seller);
        Assert.True(opportunity.IsOpen);
        Assert.Contains(opportunity.DomainEvents, e => e is OpportunityOpenedDomainEvent);
    }

    [Fact]
    public void An_opportunity_needs_to_know_what_the_customer_wants()
    {
        var exception = Assert.Throws<DomainException>(() =>
            Opportunity.Open("OPO-1", NewCustomer(), Ana, Profile with { Interest = " " }, Ana.Id, Now));

        Assert.Equal("opportunity.interest_required", exception.Code);
    }

    [Fact]
    public void Logging_a_contact_moves_a_new_opportunity_to_contacted_and_a_test_drive_to_its_stage()
    {
        var opportunity = NewOpportunity(NewCustomer());

        opportunity.LogActivity(ActivityType.Call, "Llamó para preguntar por colores", null, Ana, Now);
        Assert.Equal(OpportunityStage.Contacted, opportunity.Stage);

        opportunity.LogActivity(ActivityType.TestDrive, "Probó la MT-03 en el circuito", null, Ana, Now);
        Assert.Equal(OpportunityStage.TestDrive, opportunity.Stage);
        Assert.Equal(2, opportunity.Activities.Count);
    }

    [Fact]
    public void An_activity_cannot_be_dated_in_the_future()
    {
        var opportunity = NewOpportunity(NewCustomer());

        var exception = Assert.Throws<DomainException>(() =>
            opportunity.LogActivity(ActivityType.Visit, "Visita", Now.AddDays(1), Ana, Now));

        Assert.Equal("opportunity.activity_in_future", exception.Code);
    }

    [Fact]
    public void Negotiation_requires_a_quotation_and_quoted_is_not_chosen_by_hand()
    {
        var customer = NewCustomer();
        var opportunity = NewOpportunity(customer);

        Assert.Equal("opportunity.quotation_required",
            Assert.Throws<DomainException>(() => opportunity.MoveTo(OpportunityStage.Negotiation, Now)).Code);
        Assert.Equal("opportunity.stage_not_manual",
            Assert.Throws<DomainException>(() => opportunity.MoveTo(OpportunityStage.Quoted, Now)).Code);

        QuoteFrom(opportunity, customer);
        opportunity.MoveTo(OpportunityStage.Negotiation, Now);

        Assert.Equal(OpportunityStage.Negotiation, opportunity.Stage);
        Assert.Equal("opportunity.already_quoted",
            Assert.Throws<DomainException>(() => opportunity.MoveTo(OpportunityStage.Contacted, Now)).Code);
    }

    [Fact]
    public void A_quotation_from_an_opportunity_inherits_its_seller_and_must_be_for_the_same_customer()
    {
        var customer = NewCustomer();
        var opportunity = NewOpportunity(customer);

        var quotation = QuoteFrom(opportunity, customer);

        Assert.Equal(Ana, quotation.Seller);
        Assert.Equal(opportunity.Id, quotation.OpportunityId);
        Assert.Equal(OpportunityStage.Quoted, opportunity.Stage);

        var stranger = Customer.RegisterCustomer("Otro Cliente", DocumentId.Create("9988776"), "79999999", null, null, Now);
        var exception = Assert.Throws<DomainException>(() =>
            Quotation.Create("COT-2", stranger, Luis, opportunity, Unit, true, [], new NoDiscount(), Now, 7));
        Assert.Equal("quotation.opportunity_invalid", exception.Code);
    }

    [Fact]
    public void The_seller_follows_the_quotation_into_the_reservation_the_sale_and_its_events()
    {
        var customer = NewCustomer();
        var opportunity = NewOpportunity(customer);
        var quotation = QuoteFrom(opportunity, customer);
        quotation.Accept(Now);
        var reservation = Reservation.Request(quotation, Now);
        reservation.Activate(Now, TimeSpan.FromHours(48));

        var sale = Sale.Confirm("VTA-000001", reservation, customer, quotation, Approved, Now.AddHours(1));
        sale.RegisterUnitSold(Now.AddHours(2));
        sale.Deliver(null, Now.AddHours(3));

        Assert.Equal(Ana, reservation.Seller);
        Assert.Equal(Ana, sale.Seller);
        Assert.Equal(opportunity.Id, sale.OpportunityId);
        Assert.Contains(sale.DomainEvents, e => e is SaleConfirmedDomainEvent { Seller.Name: "Ana Rojas" });
        Assert.Contains(sale.DomainEvents, e => e is MotorcycleDeliveredDomainEvent { Seller.Name: "Ana Rojas" });
    }

    [Fact]
    public void A_confirmed_sale_wins_the_opportunity_and_a_cancelled_one_reopens_it_in_negotiation()
    {
        var opportunity = NewOpportunity(NewCustomer());
        opportunity.RecordQuotation(Now);
        var saleId = Guid.NewGuid();

        opportunity.MarkWon(saleId, Now);
        Assert.Equal(OpportunityStage.Won, opportunity.Stage);
        Assert.False(opportunity.IsOpen);
        Assert.Equal("opportunity.closed",
            Assert.Throws<DomainException>(() => opportunity.LogActivity(ActivityType.Note, "x", null, Ana, Now)).Code);

        opportunity.ReopenAfterSaleCancelled(saleId, Now);
        Assert.Equal(OpportunityStage.Negotiation, opportunity.Stage);
        Assert.Null(opportunity.SaleId);
    }

    [Fact]
    public void An_opportunity_is_lost_only_with_a_reason()
    {
        var opportunity = NewOpportunity(NewCustomer());

        Assert.Equal("opportunity.lost_reason_required",
            Assert.Throws<DomainException>(() => opportunity.MarkLost(" ", Now)).Code);

        opportunity.MarkLost("Compró en otra concesionaria", Now);

        Assert.Equal(OpportunityStage.Lost, opportunity.Stage);
        Assert.Equal("opportunity.closed",
            Assert.Throws<DomainException>(() => opportunity.MarkLost("otra vez", Now)).Code);
    }

    [Fact]
    public void Reassigning_the_seller_raises_an_event_only_when_it_changes()
    {
        var opportunity = NewOpportunity(NewCustomer());
        opportunity.ClearDomainEvents();

        opportunity.ReassignSeller(Ana, Ana.Id, Now);
        Assert.Empty(opportunity.DomainEvents);

        opportunity.ReassignSeller(Luis, Ana.Id, Now);
        Assert.Equal(Luis, opportunity.Seller);
        Assert.Contains(opportunity.DomainEvents, e => e is OpportunitySellerReassignedDomainEvent);
    }

    [Fact]
    public void An_inactive_seller_cannot_receive_work()
    {
        var seller = Seller.Register(Guid.NewGuid(), "Pedro Suárez", Now);
        seller.Deactivate(Now);

        Assert.Equal("seller.inactive", Assert.Throws<DomainException>(() => seller.ToRef()).Code);
    }
}
