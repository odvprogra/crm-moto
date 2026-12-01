import { AggregateRoot, DomainException, EMPTY_ID, Guard } from './shared/domain.js';

/** El vendedor que viaja con la oportunidad, la cotización, la reserva y la venta (R31). */
export class SellerRef {
  private constructor(
    readonly id: string,
    readonly name: string,
  ) {}

  static create(id: string, name: string | null | undefined): SellerRef {
    if (!id || id === EMPTY_ID) {
      throw new DomainException('seller.required', 'Indica el vendedor responsable.');
    }
    return new SellerRef(id, Guard.required(name, 'seller.required', 'Indica el vendedor responsable.'));
  }

  /** Para reconstruir desde la base sin volver a validar (filas antiguas pueden no tener vendedor). */
  static restore(id: string, name: string): SellerRef {
    return new SellerRef(id, name);
  }

  equals(other: SellerRef): boolean {
    return this.id === other.id;
  }
}

/** Copia local de los usuarios con rol Sales, mantenida con los eventos de Identity. */
export class Seller extends AggregateRoot {
  fullName = '';
  isActive = true;
  updatedAt = new Date(0);

  static register(userId: string, fullName: string, now: Date): Seller {
    const seller = new Seller();
    seller.id = userId;
    seller.isActive = true;
    seller.rename(fullName, now);
    return seller;
  }

  activate(fullName: string, now: Date): void {
    this.rename(fullName, now);
    this.isActive = true;
  }

  deactivate(now: Date): void {
    this.isActive = false;
    this.updatedAt = now;
  }

  toRef(): SellerRef {
    if (!this.isActive) {
      throw new DomainException('seller.inactive', 'El vendedor está inactivo; elige otro.');
    }
    return SellerRef.create(this.id, this.fullName);
  }

  private rename(fullName: string, now: Date): void {
    this.fullName = Guard.required(fullName, 'seller.name_required', 'El nombre del vendedor es obligatorio.');
    this.updatedAt = now;
  }
}
