using MotoFlow.BuildingBlocks.Domain;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Tests;

public sealed class SalesProcessTests
{
    private static readonly DateTime Now = new(2026, 11, 7, 12, 0, 0, DateTimeKind.Utc);
    private static readonly UnitSnapshot Unit = new(Guid.NewGuid(), "JKAEXK40ABN000101", "Kawasaki Ninja 400 ABS 2026", "Verde", 50000m);
    private static readonly SimulatedPayment Approved = new(PaymentMethod.Cash, "EFE-1", true, "OK");
    private static readonly SellerRef Seller = SellerRef.Create(Guid.NewGuid(), "Ana Rojas");

    private static Customer NewCustomer() =>
        Customer.RegisterCustomer("Carlos Méndez", DocumentId.Create("7654321"), "76543210", Email.Create("carlos@mail.com"), null, Now);

    private static Quotation NewQuotation(Customer customer, Discount? discount = null, IReadOnlyCollection<QuotationItemDraft>? items = null) =>
        Quotation.Create("COT-000001", customer, Seller, null, Unit, true, items ?? [], discount ?? new NoDiscount(), Now, 7);

    private static (Customer Customer, Quotation Quotation, Reservation Reservation) ActiveReservation(Customer? customer = null)
    {
        customer ??= NewCustomer();
        var quotation = NewQuotation(customer);
        quotation.Accept(Now);
        var reservation = Reservation.Request(quotation, Now);
        reservation.Activate(Now, TimeSpan.FromHours(48));
        return (customer, quotation, reservation);
    }

    [Fact]
    public void The_quotation_total_includes_extra_items_and_the_discount_strategy()
    {
        var items = new[] { new QuotationItemDraft("Casco", 1, 800m), new QuotationItemDraft("Guantes", 2, 100m) };

        var quotation = NewQuotation(NewCustomer(), new PercentageDiscount(10), items);

        Assert.Equal(51000m, quotation.Subtotal);
        Assert.Equal(5100m, quotation.DiscountAmount);
        Assert.Equal(45900m, quotation.Total);
        Assert.Equal(Now.AddDays(7), quotation.ValidUntil);
    }

    [Fact]
    public void An_amount_discount_cannot_exceed_the_subtotal()
    {
        var exception = Assert.Throws<DomainException>(() => NewQuotation(NewCustomer(), new AmountDiscount(60000m)));

        Assert.Equal("quotation.invalid_discount", exception.Code);
    }

    [Fact]
    public void A_unit_that_is_not_available_cannot_be_quoted()
    {
        var exception = Assert.Throws<DomainException>(() =>
            Quotation.Create("COT-000001", NewCustomer(), Seller, null, Unit, false, [], new NoDiscount(), Now, 7));

        Assert.Equal("quotation.unit_not_available", exception.Code);
    }

    [Fact]
    public void An_accepted_quotation_cannot_be_changed()
    {
        var quotation = NewQuotation(NewCustomer());
        quotation.Accept(Now);

        Assert.Equal("quotation.closed", Assert.Throws<DomainException>(() => quotation.Reject(Now)).Code);
        Assert.Contains(quotation.DomainEvents, e => e is QuotationAcceptedDomainEvent);
    }

    [Fact]
    public void A_quotation_past_its_validity_expires_and_cannot_be_accepted()
    {
        var quotation = NewQuotation(NewCustomer());
        var later = Now.AddDays(8);

        Assert.Equal("quotation.expired", Assert.Throws<DomainException>(() => quotation.Accept(later)).Code);
        Assert.True(quotation.ExpireIfDue(later));
        Assert.Equal(QuotationStatus.Expired, quotation.Status);
    }

    [Fact]
    public void A_reservation_expires_after_its_window_without_a_sale()
    {
        var (_, _, reservation) = ActiveReservation();

        Assert.False(reservation.ExpireIfDue(Now.AddHours(47)));
        Assert.True(reservation.ExpireIfDue(Now.AddHours(48)));
        Assert.Equal(ReservationStatus.Expired, reservation.Status);
        Assert.Contains(reservation.DomainEvents, e => e is ReservationExpiredDomainEvent);
    }

    [Fact]
    public void Confirming_a_sale_converts_the_reservation_and_asks_to_mark_the_unit_as_sold()
    {
        var (customer, quotation, reservation) = ActiveReservation();

        var sale = Sale.Confirm("VTA-000001", reservation, customer, quotation, Approved, Now.AddHours(1));

        Assert.Equal(ReservationStatus.Converted, reservation.Status);
        Assert.Equal(SaleStatus.Confirmed, sale.Status);
        Assert.Equal(quotation.Total, sale.Total);
        Assert.Contains(sale.DomainEvents, e => e is SaleConfirmedDomainEvent);
        Assert.Contains(sale.DomainEvents, e => e is PaymentSimulatedDomainEvent);
    }

    [Fact]
    public void A_prospect_must_become_a_customer_before_the_sale()
    {
        var prospect = Customer.RegisterProspect("Marco Ruiz", "70011122", null, "Ninja 400", Now);
        var (_, quotation, reservation) = ActiveReservation(prospect);

        var exception = Assert.Throws<DomainException>(() => Sale.Confirm("VTA-1", reservation, prospect, quotation, Approved, Now));

        Assert.Equal("sale.customer_is_prospect", exception.Code);
        Assert.Equal(ReservationStatus.Active, reservation.Status);
    }

    [Fact]
    public void A_rejected_payment_keeps_the_reservation_active()
    {
        var (customer, quotation, reservation) = ActiveReservation();
        var rejected = new SimulatedPayment(PaymentMethod.Card, "****0000", false, "La tarjeta fue rechazada (simulado).");

        var exception = Assert.Throws<DomainException>(() => Sale.Confirm("VTA-1", reservation, customer, quotation, rejected, Now));

        Assert.Equal("sale.payment_rejected", exception.Code);
        Assert.Equal(ReservationStatus.Active, reservation.Status);
    }

    [Fact]
    public void The_motorcycle_is_delivered_only_after_the_unit_is_confirmed_as_sold()
    {
        var (customer, quotation, reservation) = ActiveReservation();
        var sale = Sale.Confirm("VTA-1", reservation, customer, quotation, Approved, Now);

        Assert.Equal("sale.unit_not_confirmed", Assert.Throws<DomainException>(() => sale.Deliver(null, Now)).Code);

        sale.RegisterUnitSold(Now);
        sale.Deliver("Entregada con casco", Now);

        Assert.Equal(SaleStatus.Delivered, sale.Status);
        Assert.Contains(sale.DomainEvents, e => e is MotorcycleDeliveredDomainEvent);
    }

    [Fact]
    public void A_sale_is_cancelled_only_with_a_reason_and_before_delivery()
    {
        var (customer, quotation, reservation) = ActiveReservation();
        var sale = Sale.Confirm("VTA-1", reservation, customer, quotation, Approved, Now);

        Assert.Equal("sale.cancel_reason_required", Assert.Throws<DomainException>(() => sale.Cancel(" ", Now)).Code);

        sale.Cancel("El cliente desistió", Now);

        Assert.Equal(SaleStatus.Cancelled, sale.Status);
        Assert.Contains(sale.DomainEvents, e => e is SaleCancelledDomainEvent);
    }

    [Fact]
    public void A_prospect_becomes_a_customer_with_a_document()
    {
        var prospect = Customer.RegisterProspect("Marco Ruiz", "70011122", null, "Ninja 400", Now);

        prospect.ConvertToCustomer(DocumentId.Create("1234567-1A"), Now);

        Assert.Equal(CustomerType.Customer, prospect.Type);
        Assert.Equal("customer.already_customer", Assert.Throws<DomainException>(() =>
            prospect.ConvertToCustomer(DocumentId.Create("9999999"), Now)).Code);
    }
}
