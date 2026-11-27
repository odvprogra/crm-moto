using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public sealed record ActivateReservationCommand(Guid ReservationId) : IRequest;

public sealed record RejectReservationCommand(Guid ReservationId, string Reason) : IRequest;

public sealed record CancelReservationCommand(Guid ReservationId, string? Reason) : IRequest;

public sealed record ExpireDueReservationsCommand : IRequest<int>;

public sealed record RecordUnitReleasedCommand(Guid? ReservationId, Guid? SaleId) : IRequest;

public sealed class ReservationHandlers(
    IReservationRepository reservations,
    IQuotationRepository quotations,
    ISaleRepository sales,
    SellerResolver sellers,
    IUnitOfWork unitOfWork,
    SalesSettings settings,
    TimeProvider clock) :
    IRequestHandler<ActivateReservationCommand>,
    IRequestHandler<RejectReservationCommand>,
    IRequestHandler<CancelReservationCommand>,
    IRequestHandler<ExpireDueReservationsCommand, int>,
    IRequestHandler<RecordUnitReleasedCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public Task Handle(ActivateReservationCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ReservationId, r => r.Activate(Now, TimeSpan.FromHours(settings.ReservationExpirationHours)), cancellationToken);

    public async Task Handle(RejectReservationCommand command, CancellationToken cancellationToken)
    {
        var reservation = await reservations.GetAsync(command.ReservationId, cancellationToken) ?? throw SalesErrors.ReservationNotFound();
        reservation.Reject(command.Reason, Now);
        if (await quotations.GetAsync(reservation.QuotationId, cancellationToken) is { } quotation)
        {
            quotation.ReopenAfterReservationRejected(reservation.Id, Now);
        }
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(CancelReservationCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ReservationId, r =>
        {
            sellers.EnsureCanManage(r.Seller.Id);
            r.Cancel(command.Reason, Now);
        }, cancellationToken);

    public async Task<int> Handle(ExpireDueReservationsCommand command, CancellationToken cancellationToken)
    {
        var due = await reservations.ListActivePastExpirationAsync(Now, cancellationToken);
        var expired = due.Count(reservation => reservation.ExpireIfDue(Now));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return expired;
    }

    public async Task Handle(RecordUnitReleasedCommand command, CancellationToken cancellationToken)
    {
        if (command.SaleId is { } saleId && await sales.GetAsync(saleId, cancellationToken) is { } sale)
        {
            sale.RecordUnitReleased(Now);
        }
        else if (command.ReservationId is { } reservationId && await reservations.GetAsync(reservationId, cancellationToken) is { } reservation)
        {
            reservation.RecordUnitReleased(Now);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task ChangeAsync(Guid reservationId, Action<Reservation> change, CancellationToken cancellationToken)
    {
        var reservation = await reservations.GetAsync(reservationId, cancellationToken) ?? throw SalesErrors.ReservationNotFound();
        change(reservation);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ConfirmSaleCommand(Guid ReservationId, PaymentMethod PaymentMethod, string? PaymentReference) : IRequest<Guid>;

public sealed class ConfirmSaleValidator : AbstractValidator<ConfirmSaleCommand>
{
    public ConfirmSaleValidator()
    {
        RuleFor(c => c.ReservationId).NotEmpty().WithMessage("Indica la reserva.");
        RuleFor(c => c.PaymentMethod).IsInEnum().WithMessage("El método de pago no es válido.");
    }
}

public sealed class ConfirmSaleHandler(
    IReservationRepository reservations,
    ICustomerRepository customers,
    IQuotationRepository quotations,
    ISaleRepository sales,
    SellerResolver sellers,
    IPaymentSimulator payments,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<ConfirmSaleCommand, Guid>
{
    public async Task<Guid> Handle(ConfirmSaleCommand command, CancellationToken cancellationToken)
    {
        var reservation = await reservations.GetAsync(command.ReservationId, cancellationToken) ?? throw SalesErrors.ReservationNotFound();
        sellers.EnsureCanManage(reservation.Seller.Id);
        var customer = await customers.GetAsync(reservation.CustomerId, cancellationToken) ?? throw SalesErrors.CustomerNotFound();
        var quotation = await quotations.GetAsync(reservation.QuotationId, cancellationToken) ?? throw SalesErrors.QuotationNotFound();
        var payment = payments.Process(command.PaymentMethod, command.PaymentReference, quotation.Total);

        var sale = Sale.Confirm(
            await sales.NextNumberAsync(cancellationToken), reservation, customer, quotation, payment, clock.GetUtcNow().UtcDateTime);
        sales.Add(sale);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return sale.Id;
    }
}

public sealed record RegisterUnitSoldCommand(Guid SaleId) : IRequest;

public sealed record DeliverSaleCommand(Guid SaleId, string? Notes) : IRequest;

public sealed record CancelSaleCommand(Guid SaleId, string Reason) : IRequest;

public sealed record RecordOwnerAssignedCommand(Guid SaleId) : IRequest;

public sealed class CancelSaleValidator : AbstractValidator<CancelSaleCommand>
{
    public CancelSaleValidator() =>
        RuleFor(c => c.Reason).NotEmpty().MaximumLength(300).WithMessage("Indica el motivo de la cancelación (máximo 300 caracteres).");
}

public sealed class SaleHandlers(ISaleRepository sales, SellerResolver sellers, IUnitOfWork unitOfWork, TimeProvider clock) :
    IRequestHandler<RegisterUnitSoldCommand>,
    IRequestHandler<DeliverSaleCommand>,
    IRequestHandler<CancelSaleCommand>,
    IRequestHandler<RecordOwnerAssignedCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public Task Handle(RegisterUnitSoldCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.SaleId, sale => sale.RegisterUnitSold(Now), cancellationToken);

    public Task Handle(DeliverSaleCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.SaleId, sale =>
        {
            sellers.EnsureCanManage(sale.Seller.Id);
            sale.Deliver(command.Notes, Now);
        }, cancellationToken);

    public Task Handle(CancelSaleCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.SaleId, sale =>
        {
            sellers.EnsureCanManage(sale.Seller.Id);
            sale.Cancel(command.Reason, Now);
        }, cancellationToken);

    public Task Handle(RecordOwnerAssignedCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.SaleId, sale => sale.RecordOwnerAssigned(Now), cancellationToken);

    private async Task ChangeAsync(Guid saleId, Action<Sale> change, CancellationToken cancellationToken)
    {
        var sale = await sales.GetAsync(saleId, cancellationToken) ?? throw SalesErrors.SaleNotFound();
        change(sale);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ReservationFilter(string? Status, Guid? CustomerId, Guid? SellerId = null);

public sealed record ListReservationsQuery(PageRequest Page, ReservationFilter Filter) : IRequest<PagedList<ReservationDto>>;

public sealed record GetReservationQuery(Guid ReservationId) : IRequest<ReservationDto?>;

public sealed record SaleFilter(string? Status, Guid? CustomerId, string? Search, Guid? SellerId = null);

public sealed record ListSalesQuery(PageRequest Page, SaleFilter Filter) : IRequest<PagedList<SaleDto>>;

public sealed record GetSaleQuery(Guid SaleId) : IRequest<SaleDto?>;

public sealed record GetSalesSummaryQuery(Guid? SellerId = null) : IRequest<SalesSummaryDto>;

public static class SalesErrors
{
    public static NotFoundException CustomerNotFound() => new("customer.not_found", "El cliente no existe.");

    public static NotFoundException QuotationNotFound() => new("quotation.not_found", "La cotización no existe.");

    public static NotFoundException ReservationNotFound() => new("reservation.not_found", "La reserva no existe.");

    public static NotFoundException SaleNotFound() => new("sale.not_found", "La venta no existe.");

    public static NotFoundException OpportunityNotFound() => new("opportunity.not_found", "La oportunidad no existe.");
}
