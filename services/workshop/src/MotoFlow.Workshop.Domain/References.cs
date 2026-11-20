using MotoFlow.BuildingBlocks.Domain;

namespace MotoFlow.Workshop.Domain;

public sealed class MotorcycleRef : AggregateRoot
{
    private MotorcycleRef()
    {
    }

    public string? Vin { get; private set; }
    public string? SerialNumber { get; private set; }
    public string Origin { get; private set; } = string.Empty;
    public string Brand { get; private set; } = string.Empty;
    public string Model { get; private set; } = string.Empty;
    public int Year { get; private set; }
    public string Color { get; private set; } = string.Empty;
    public Guid OwnerId { get; private set; }
    public string OwnerName { get; private set; } = string.Empty;
    public DateTime UpdatedAt { get; private set; }

    public string Identifier => Vin ?? SerialNumber ?? string.Empty;
    public string Description => $"{Brand} {Model} {Year}";

    public static MotorcycleRef Create(Guid unitId, DateTime now)
    {
        var reference = new MotorcycleRef { UpdatedAt = now };
        reference.Id = unitId;
        return reference;
    }

    public void Update(
        string? vin, string? serialNumber, string origin, string brand, string model, int year, string color,
        Guid ownerId, string ownerName, DateTime now)
    {
        Vin = vin;
        SerialNumber = serialNumber;
        Origin = origin;
        Brand = brand;
        Model = model;
        Year = year;
        Color = color;
        OwnerId = ownerId;
        OwnerName = ownerName;
        UpdatedAt = now;
    }
}

public sealed record TechnicianRegisteredDomainEvent(Guid TechnicianId, string FullName) : DomainEvent;

public sealed record TechnicianDeactivatedDomainEvent(Guid TechnicianId) : DomainEvent;

public sealed class Technician : AggregateRoot
{
    private Technician()
    {
    }

    public string FullName { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
    public DateTime CreatedAt { get; private set; }

    public static Technician Register(Guid userId, string fullName, DateTime now)
    {
        var technician = new Technician
        {
            FullName = Guard.Required(fullName, "technician.name_required", "El nombre del técnico es obligatorio."),
            IsActive = true,
            CreatedAt = now,
        };
        technician.Id = userId;
        technician.Raise(new TechnicianRegisteredDomainEvent(userId, technician.FullName));
        return technician;
    }

    public void Activate(string fullName)
    {
        FullName = Guard.Required(fullName, "technician.name_required", "El nombre del técnico es obligatorio.");
        IsActive = true;
    }

    public void Deactivate()
    {
        if (!IsActive)
        {
            return;
        }

        IsActive = false;
        Raise(new TechnicianDeactivatedDomainEvent(Id));
    }
}

public interface ITechnicianWorkload
{
    Task<int> CountInProgressAsync(Guid technicianId, CancellationToken cancellationToken);
}

public sealed class TechnicianWorkloadPolicy(ITechnicianWorkload workload, int maxOrdersInProgress)
{
    public int MaxOrdersInProgress { get; } = maxOrdersInProgress;

    public async Task EnsureCanStartAsync(ServiceOrder order, CancellationToken cancellationToken)
    {
        if (order.TechnicianId is not { } technicianId)
        {
            return;
        }

        var inProgress = await workload.CountInProgressAsync(technicianId, cancellationToken);
        if (inProgress >= MaxOrdersInProgress)
        {
            throw new DomainException(
                "service_order.technician_overloaded",
                $"El técnico ya tiene {inProgress} órdenes en proceso; el máximo es {MaxOrdersInProgress}.");
        }
    }
}
