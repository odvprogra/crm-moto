using MediatR;
using MotoFlow.BuildingBlocks.Application;
using MotoFlow.Sales.Domain;

namespace MotoFlow.Sales.Application;

public sealed class SellerResolver(ISellerRepository sellers, ICurrentUser currentUser, TimeProvider clock)
{
    public SellerRef CurrentUser => SellerRef.Create(currentUser.UserId, currentUser.Name);

    public Guid CurrentUserId => currentUser.UserId;

    public void EnsureCanManage(Guid ownerSellerId)
    {
        if (!currentUser.IsInRole(Roles.Admin) && ownerSellerId != currentUser.UserId)
        {
            throw new ForbiddenException(
                "sales.not_assigned_to_you",
                "Solo el vendedor asignado o un administrador puede modificar este registro.");
        }
    }

    public async Task<SellerRef> ResolveAsync(Guid? sellerId, CancellationToken cancellationToken)
    {
        if (sellerId is null || sellerId == currentUser.UserId)
        {
            var self = CurrentUser;
            if (currentUser.IsInRole(Roles.Sales) && await sellers.GetAsync(self.Id, cancellationToken) is null)
            {
                sellers.Add(Seller.Register(self.Id, self.Name, clock.GetUtcNow().UtcDateTime));
            }

            return self;
        }

        if (!currentUser.IsInRole(Roles.Admin))
        {
            throw new ForbiddenException("seller.assign_forbidden", "Solo el administrador asigna el trabajo a otro vendedor.");
        }

        var seller = await sellers.GetAsync(sellerId.Value, cancellationToken)
            ?? throw new NotFoundException("seller.not_found", "El vendedor no existe o no tiene el rol de asesor comercial.");
        return seller.ToRef();
    }
}

public sealed record SyncSellerCommand(Guid UserId, string FullName, IReadOnlyList<string> Roles) : IRequest;

public sealed record DeactivateSellerCommand(Guid UserId) : IRequest;

public sealed class SellerSynchronizationHandlers(ISellerRepository sellers, IUnitOfWork unitOfWork, TimeProvider clock) :
    IRequestHandler<SyncSellerCommand>,
    IRequestHandler<DeactivateSellerCommand>
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task Handle(SyncSellerCommand command, CancellationToken cancellationToken)
    {
        var seller = await sellers.GetAsync(command.UserId, cancellationToken);
        var sells = command.Roles.Contains(Roles.Sales);

        if (seller is null && sells)
        {
            sellers.Add(Seller.Register(command.UserId, command.FullName, Now));
        }
        else if (seller is not null && sells)
        {
            seller.Activate(command.FullName, Now);
        }
        else
        {
            seller?.Deactivate(Now);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task Handle(DeactivateSellerCommand command, CancellationToken cancellationToken)
    {
        var seller = await sellers.GetAsync(command.UserId, cancellationToken);
        seller?.Deactivate(Now);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

public sealed record ListSellersQuery(bool IncludeInactive, DateTime? From = null, DateTime? To = null) : IRequest<IReadOnlyList<SellerDto>>;
