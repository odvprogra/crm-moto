using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public interface ICustomerRepository
{
    Task<Customer?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> DocumentExistsAsync(DocumentId documentId, CancellationToken cancellationToken);
    void Add(Customer customer);
}

public interface IQuotationRepository
{
    Task<Quotation?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<Quotation>> ListOpenPastValidityAsync(DateTime now, CancellationToken cancellationToken);
    Task<string> NextNumberAsync(CancellationToken cancellationToken);
    void Add(Quotation quotation);
}

public interface IReservationRepository
{
    Task<Reservation?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<Reservation>> ListActivePastExpirationAsync(DateTime now, CancellationToken cancellationToken);
    void Add(Reservation reservation);
}

public interface ISaleRepository
{
    Task<Sale?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<string> NextNumberAsync(CancellationToken cancellationToken);
    void Add(Sale sale);
}

public sealed record CatalogUnit(Guid Id, string Identifier, string Description, string Color, decimal Price, string Status)
{
    public bool IsAvailable => Status == "available";
}

public interface IMotorcycleCatalog
{
    Task<CatalogUnit?> GetUnitAsync(Guid unitId, CancellationToken cancellationToken);
}

public interface IPaymentSimulator
{
    SimulatedPayment Process(PaymentMethod method, string? reference, decimal amount);
}

public sealed record SalesSettings(int QuotationValidityDays, int ReservationExpirationHours);

public interface IOpportunityRepository
{
    Task<Opportunity?> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<Opportunity>> ListDueFollowUpsAsync(DateTime now, CancellationToken cancellationToken);
    Task<string> NextNumberAsync(CancellationToken cancellationToken);
    void Add(Opportunity opportunity);
}

public interface ISellerRepository
{
    Task<Seller?> GetAsync(Guid id, CancellationToken cancellationToken);
    void Add(Seller seller);
}
