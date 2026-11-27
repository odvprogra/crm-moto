using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Sales.Domain;

public sealed record SellerRef(Guid Id, string Name)
{
    public static SellerRef Create(Guid id, string? name)
    {
        if (id == Guid.Empty)
        {
            throw new DomainException("seller.required", "Indica el vendedor responsable.");
        }

        return new SellerRef(id, Guard.Required(name, "seller.required", "Indica el vendedor responsable."));
    }
}

public sealed class Seller : AggregateRoot
{
    private Seller()
    {
    }

    public string FullName { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public static Seller Register(Guid userId, string fullName, DateTime now)
    {
        var seller = new Seller { IsActive = true };
        seller.Id = userId;
        seller.Rename(fullName, now);
        return seller;
    }

    public void Activate(string fullName, DateTime now)
    {
        Rename(fullName, now);
        IsActive = true;
    }

    public void Deactivate(DateTime now)
    {
        IsActive = false;
        UpdatedAt = now;
    }

    public SellerRef ToRef()
    {
        if (!IsActive)
        {
            throw new DomainException("seller.inactive", "El vendedor está inactivo; elige otro.");
        }

        return SellerRef.Create(Id, FullName);
    }

    private void Rename(string fullName, DateTime now)
    {
        FullName = Guard.Required(fullName, "seller.name_required", "El nombre del vendedor es obligatorio.");
        UpdatedAt = now;
    }
}
