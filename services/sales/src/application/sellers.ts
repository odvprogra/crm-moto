import { Seller, SellerRef } from '../domain/sellers.js';
import type { SellerRepository, Actor } from './ports.js';
import { ForbiddenError, NotFoundError, Roles, type Clock, type UnitOfWork } from './shared/application.js';

/** Decide qué vendedor queda a cargo de cada operación (R31). */
export class SellerResolver {
  constructor(
    private readonly sellers: SellerRepository,
    private readonly actor: Actor,
    private readonly clock: Clock,
  ) {}

  get currentUser(): SellerRef {
    return SellerRef.create(this.actor.userId, this.actor.name);
  }

  get currentUserId(): string {
    return this.actor.userId;
  }

  ensureCanManage(ownerSellerId: string): void {
    if (!this.actor.roles.includes(Roles.Admin) && ownerSellerId !== this.actor.userId) {
      throw new ForbiddenError('sales.not_assigned_to_you', 'Solo el vendedor asignado o un administrador puede modificar este registro.');
    }
  }

  async resolve(sellerId: string | null): Promise<SellerRef> {
    if (sellerId === null || sellerId === this.actor.userId) {
      const self = this.currentUser;
      if (this.actor.roles.includes(Roles.Sales) && (await this.sellers.get(self.id)) === null) {
        this.sellers.add(Seller.register(self.id, self.name, this.clock.now()));
      }
      return self;
    }

    if (!this.actor.roles.includes(Roles.Admin)) {
      throw new ForbiddenError('seller.assign_forbidden', 'Solo el administrador asigna el trabajo a otro vendedor.');
    }

    const seller = await this.sellers.get(sellerId);
    if (!seller) {
      throw new NotFoundError('seller.not_found', 'El vendedor no existe o no tiene el rol de asesor comercial.');
    }
    return seller.toRef();
  }
}

/** Mantiene la copia local de vendedores con los eventos de Identity. */
export class SellerSynchronization {
  constructor(
    private readonly sellers: SellerRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async sync(userId: string, fullName: string, roles: string[]): Promise<void> {
    await this.unitOfWork.run(async () => {
      const seller = await this.sellers.get(userId);
      const sells = roles.includes(Roles.Sales);
      if (seller === null && sells) {
        this.sellers.add(Seller.register(userId, fullName, this.clock.now()));
      } else if (seller !== null && sells) {
        seller.activate(fullName, this.clock.now());
      } else {
        seller?.deactivate(this.clock.now());
      }
    });
  }

  async deactivate(userId: string): Promise<void> {
    await this.unitOfWork.run(async () => {
      const seller = await this.sellers.get(userId);
      seller?.deactivate(this.clock.now());
    });
  }
}
