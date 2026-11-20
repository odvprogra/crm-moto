using FluentValidation;
using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Workshop.Domain;

namespace MotoFlow.Workshop.Application;

public sealed record CreateServiceOrderCommand(Guid MotorcycleId, string Reason, int MileageKm) : IRequest<Guid>;

public sealed class CreateServiceOrderValidator : AbstractValidator<CreateServiceOrderCommand>
{
    public CreateServiceOrderValidator()
    {
        RuleFor(c => c.MotorcycleId).NotEmpty().WithMessage("Indica la moto.");
        RuleFor(c => c.Reason).NotEmpty().MaximumLength(500).WithMessage("Indica el motivo de ingreso (máximo 500 caracteres).");
        RuleFor(c => c.MileageKm).GreaterThanOrEqualTo(0).WithMessage("El kilometraje no puede ser negativo.");
    }
}

public sealed class CreateServiceOrderHandler(
    IMotorcycleRefRepository motorcycles,
    IServiceOrderRepository orders,
    ICurrentUser currentUser,
    IUnitOfWork unitOfWork,
    TimeProvider clock) : IRequestHandler<CreateServiceOrderCommand, Guid>
{
    public async Task<Guid> Handle(CreateServiceOrderCommand command, CancellationToken cancellationToken)
    {
        var motorcycle = await motorcycles.GetAsync(command.MotorcycleId, cancellationToken)
            ?? throw new NotFoundException(
                "service_order.motorcycle_not_registered",
                "La moto todavía no figura en el taller. Si acabas de registrarla o entregarla, espera unos segundos.");

        var order = ServiceOrder.Create(
            await orders.NextNumberAsync(cancellationToken), motorcycle, command.Reason, command.MileageKm, currentUser.Name,
            clock.GetUtcNow().UtcDateTime);
        orders.Add(order);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return order.Id;
    }
}

public sealed record AssignTechnicianCommand(Guid ServiceOrderId, Guid TechnicianId) : IRequest;

public sealed record RegisterDiagnosisCommand(Guid ServiceOrderId, string Description) : IRequest;

public sealed record StartWorkCommand(Guid ServiceOrderId) : IRequest;

public sealed record AddWorkItemCommand(Guid ServiceOrderId, string Description, decimal LaborCost) : IRequest;

public sealed record AddObservationCommand(Guid ServiceOrderId, string Text) : IRequest;

public sealed record RequestPartCommand(Guid ServiceOrderId, Guid PartId, int Quantity) : IRequest;

public sealed record RegisterPartUsageCommand(Guid ServiceOrderId, Guid PartUsageId, int QuantityUsed) : IRequest;

public sealed record SendToQualityControlCommand(Guid ServiceOrderId) : IRequest;

public sealed record ApproveQualityControlCommand(Guid ServiceOrderId, string? Notes) : IRequest;

public sealed record RejectQualityControlCommand(Guid ServiceOrderId, string Notes) : IRequest;

public sealed record DeliverServiceOrderCommand(Guid ServiceOrderId) : IRequest;

public sealed record CancelServiceOrderCommand(Guid ServiceOrderId, string Reason) : IRequest;

public sealed class RegisterDiagnosisValidator : AbstractValidator<RegisterDiagnosisCommand>
{
    public RegisterDiagnosisValidator() =>
        RuleFor(c => c.Description).NotEmpty().MaximumLength(2000).WithMessage("El diagnóstico es obligatorio (máximo 2000 caracteres).");
}

public sealed class AddWorkItemValidator : AbstractValidator<AddWorkItemCommand>
{
    public AddWorkItemValidator()
    {
        RuleFor(c => c.Description).NotEmpty().MaximumLength(300).WithMessage("Describe el trabajo (máximo 300 caracteres).");
        RuleFor(c => c.LaborCost).GreaterThanOrEqualTo(0).WithMessage("El costo de mano de obra no puede ser negativo.");
    }
}

public sealed class AddObservationValidator : AbstractValidator<AddObservationCommand>
{
    public AddObservationValidator() =>
        RuleFor(c => c.Text).NotEmpty().MaximumLength(1000).WithMessage("La observación es obligatoria (máximo 1000 caracteres).");
}

public sealed class RequestPartValidator : AbstractValidator<RequestPartCommand>
{
    public RequestPartValidator()
    {
        RuleFor(c => c.PartId).NotEmpty().WithMessage("Indica el repuesto.");
        RuleFor(c => c.Quantity).GreaterThan(0).WithMessage("La cantidad debe ser mayor a cero.");
    }
}

public sealed class RejectQualityControlValidator : AbstractValidator<RejectQualityControlCommand>
{
    public RejectQualityControlValidator() =>
        RuleFor(c => c.Notes).NotEmpty().MaximumLength(1000).WithMessage("Explica qué hay que corregir (máximo 1000 caracteres).");
}

public sealed class CancelServiceOrderValidator : AbstractValidator<CancelServiceOrderCommand>
{
    public CancelServiceOrderValidator() =>
        RuleFor(c => c.Reason).NotEmpty().MaximumLength(300).WithMessage("Indica el motivo de la cancelación (máximo 300 caracteres).");
}

public sealed class ServiceOrderHandlers(
    IServiceOrderRepository orders,
    ITechnicianRepository technicians,
    TechnicianWorkloadPolicy workloadPolicy,
    ICurrentUser currentUser,
    IUnitOfWork unitOfWork,
    TimeProvider clock) :
    IRequestHandler<AssignTechnicianCommand>,
    IRequestHandler<RegisterDiagnosisCommand>,
    IRequestHandler<StartWorkCommand>,
    IRequestHandler<AddWorkItemCommand>,
    IRequestHandler<AddObservationCommand>,
    IRequestHandler<RequestPartCommand>,
    IRequestHandler<RegisterPartUsageCommand>,
    IRequestHandler<SendToQualityControlCommand>,
    IRequestHandler<ApproveQualityControlCommand>,
    IRequestHandler<RejectQualityControlCommand>,
    IRequestHandler<DeliverServiceOrderCommand>,
    IRequestHandler<CancelServiceOrderCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private string Actor => currentUser.Name;

    public async Task Handle(AssignTechnicianCommand command, CancellationToken cancellationToken)
    {
        var order = await LoadAsync(command.ServiceOrderId, cancellationToken);
        var technician = await technicians.GetAsync(command.TechnicianId, cancellationToken)
            ?? throw new NotFoundException("technician.not_found", "El técnico no existe.");
        order.AssignTechnician(technician, Actor, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(RegisterDiagnosisCommand command, CancellationToken cancellationToken) =>
        WorkOnAsync(command.ServiceOrderId, order => order.RegisterDiagnosis(command.Description, Actor, Now), cancellationToken);

    public async Task Handle(StartWorkCommand command, CancellationToken cancellationToken)
    {
        var order = await LoadAsync(command.ServiceOrderId, cancellationToken);
        EnsureAssignedToCurrentUser(order);
        await workloadPolicy.EnsureCanStartAsync(order, cancellationToken);
        order.StartWork(Actor, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(AddWorkItemCommand command, CancellationToken cancellationToken) =>
        WorkOnAsync(command.ServiceOrderId, order => order.AddWorkItem(command.Description, command.LaborCost, Actor, Now), cancellationToken);

    public async Task Handle(AddObservationCommand command, CancellationToken cancellationToken)
    {
        var order = await LoadAsync(command.ServiceOrderId, cancellationToken);
        order.AddObservation(command.Text, Actor, Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public Task Handle(RequestPartCommand command, CancellationToken cancellationToken) =>
        WorkOnAsync(command.ServiceOrderId, order => order.RequestPart(command.PartId, command.Quantity, Actor, Now), cancellationToken);

    public Task Handle(RegisterPartUsageCommand command, CancellationToken cancellationToken) =>
        WorkOnAsync(command.ServiceOrderId, order => order.RegisterPartUsage(command.PartUsageId, command.QuantityUsed, Actor, Now), cancellationToken);

    public Task Handle(SendToQualityControlCommand command, CancellationToken cancellationToken) =>
        WorkOnAsync(command.ServiceOrderId, order => order.SendToQualityControl(Actor, Now), cancellationToken);

    public Task Handle(ApproveQualityControlCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.ApproveQualityControl(command.Notes, Actor, Now), cancellationToken);

    public Task Handle(RejectQualityControlCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.RejectQualityControl(command.Notes, Actor, Now), cancellationToken);

    public Task Handle(DeliverServiceOrderCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.Deliver(Actor, Now), cancellationToken);

    public Task Handle(CancelServiceOrderCommand command, CancellationToken cancellationToken) =>
        ChangeAsync(command.ServiceOrderId, order => order.Cancel(command.Reason, Actor, Now), cancellationToken);

    private async Task WorkOnAsync(Guid orderId, Action<ServiceOrder> change, CancellationToken cancellationToken)
    {
        var order = await LoadAsync(orderId, cancellationToken);
        EnsureAssignedToCurrentUser(order);
        change(order);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task ChangeAsync(Guid orderId, Action<ServiceOrder> change, CancellationToken cancellationToken)
    {
        var order = await LoadAsync(orderId, cancellationToken);
        change(order);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task<ServiceOrder> LoadAsync(Guid orderId, CancellationToken cancellationToken) =>
        await orders.GetAsync(orderId, cancellationToken) ?? throw WorkshopErrors.OrderNotFound();

    private void EnsureAssignedToCurrentUser(ServiceOrder order)
    {
        var supervises = currentUser.IsInRole(Roles.Admin) || currentUser.IsInRole(Roles.WorkshopManager);
        if (!supervises && order.TechnicianId != currentUser.UserId)
        {
            throw new ForbiddenException("service_order.not_assigned_to_you", "Solo el técnico asignado puede trabajar esta orden.");
        }
    }
}

public sealed class AddMaintenanceRecordWhenDelivered(
    IServiceOrderRepository orders,
    IMaintenanceRecordRepository records,
    TimeProvider clock) : DomainEventHandler<ServiceOrderDeliveredDomainEvent>
{
    protected override async Task OnHandleAsync(ServiceOrderDeliveredDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        var order = await orders.GetAsync(domainEvent.ServiceOrderId, cancellationToken) ?? throw WorkshopErrors.OrderNotFound();
        records.Add(MaintenanceRecord.FromDeliveredOrder(order, clock.GetUtcNow().UtcDateTime));
    }
}

public sealed record OrderFilter(string? Status, Guid? TechnicianId, bool ActiveOnly, string? Search);

public sealed record ListServiceOrdersQuery(PageRequest Page, OrderFilter Filter) : IRequest<PagedList<ServiceOrderSummaryDto>>;

public sealed record GetServiceOrderQuery(Guid ServiceOrderId) : IRequest<ServiceOrderDto?>;

public sealed record GetWorkshopSummaryQuery : IRequest<WorkshopSummaryDto>;

public sealed record ListTechniciansQuery : IRequest<IReadOnlyList<TechnicianDto>>;

public sealed record ListMaintenanceRecordsQuery(PageRequest Page, Guid? MotorcycleId, string? Identifier) : IRequest<PagedList<MaintenanceRecordDto>>;

public sealed record SearchWorkshopMotorcyclesQuery(string? Search) : IRequest<IReadOnlyList<WorkshopMotorcycleDto>>;

public static class WorkshopErrors
{
    public static NotFoundException OrderNotFound() => new("service_order.not_found", "La orden de servicio no existe.");
}
