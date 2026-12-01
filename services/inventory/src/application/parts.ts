import { Part, PartCode, type InventoryDomainEvent } from '../domain/part.js';
import type { DomainEvent } from '../domain/shared/domain.js';
import { InventoryEvents } from './contracts.js';
import {
  ConflictError,
  NotFoundError,
  Validator,
  isBlank,
  type Clock,
  type IntegrationMessage,
  type PageRequest,
  type PagedList,
  type UnitOfWork,
} from './shared/application.js';

// Puertos

export interface PartRepository {
  get(id: string): Promise<Part | null>;
  listWithOpenReservationsForOrder(serviceOrderId: string): Promise<Part[]>;
  codeExists(code: PartCode): Promise<boolean>;
  add(part: Part): void;
}

export interface PartDto {
  id: string;
  code: string;
  name: string;
  unitPrice: number;
  stock: number;
  reserved: number;
  available: number;
  minimumStock: number;
  isLowStock: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StockReservationDto {
  id: string;
  serviceOrderId: string;
  partUsageId: string;
  quantity: number;
  quantityConsumed: number;
  status: string;
  createdAt: Date;
}

export interface StockMovementDto {
  id: string;
  type: string;
  quantity: number;
  reference: string;
  createdAt: Date;
}

export interface PartDetailDto {
  part: PartDto;
  openReservations: StockReservationDto[];
  recentMovements: StockMovementDto[];
}

export interface PartQueries {
  list(page: PageRequest, search: string | null, lowStockOnly: boolean): Promise<PagedList<PartDto>>;
  get(id: string): Promise<PartDetailDto | null>;
}

// Comandos

export interface RegisterPartCommand {
  code: string | null;
  name: string | null;
  unitPrice: number;
  minimumStock: number;
  initialStock: number;
}

export interface UpdatePartCommand {
  name: string | null;
  unitPrice: number;
  minimumStock: number;
}

export interface ReplenishStockCommand {
  quantity: number;
  reference: string | null;
}

export const PartErrors = {
  notFound: () => new NotFoundError('part.not_found', 'El repuesto no existe.'),
};

/** Casos de uso de escritura de Inventory. */
export class PartService {
  constructor(
    private readonly parts: PartRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async register(command: RegisterPartCommand): Promise<string> {
    new Validator()
      .check(!isBlank(command.code), 'code', 'El código es obligatorio.')
      .check(!isBlank(command.name) && command.name!.length <= 120, 'name', 'El nombre es obligatorio (máximo 120 caracteres).')
      .check(command.unitPrice >= 0, 'unitPrice', 'El precio no puede ser negativo.')
      .check(command.minimumStock >= 0, 'minimumStock', 'El stock mínimo no puede ser negativo.')
      .check(command.initialStock >= 0, 'initialStock', 'El stock inicial no puede ser negativo.')
      .throwIfInvalid();

    return this.unitOfWork.run(async () => {
      const code = PartCode.create(command.code);
      if (await this.parts.codeExists(code)) {
        throw new ConflictError('part.code_taken', 'Ya existe un repuesto con ese código.');
      }
      const part = Part.register(code, command.name!, command.unitPrice, command.minimumStock, command.initialStock, this.clock.now());
      this.parts.add(part);
      return part.id;
    });
  }

  async update(partId: string, command: UpdatePartCommand): Promise<void> {
    new Validator()
      .check(!isBlank(command.name) && command.name!.length <= 120, 'name', 'El nombre es obligatorio (máximo 120 caracteres).')
      .check(command.unitPrice >= 0, 'unitPrice', 'El precio no puede ser negativo.')
      .check(command.minimumStock >= 0, 'minimumStock', 'El stock mínimo no puede ser negativo.')
      .throwIfInvalid();
    await this.change(partId, (part) => part.update(command.name!, command.unitPrice, command.minimumStock, this.clock.now()));
  }

  async replenish(partId: string, command: ReplenishStockCommand): Promise<void> {
    new Validator().check(command.quantity > 0, 'quantity', 'La cantidad debe ser mayor a cero.').throwIfInvalid();
    await this.change(partId, (part) => part.replenish(command.quantity, command.reference, this.clock.now()));
  }

  async reserve(serviceOrderId: string, partUsageId: string, partId: string, quantity: number): Promise<void> {
    await this.change(partId, (part) => part.reserve(serviceOrderId, partUsageId, quantity, this.clock.now()));
  }

  async consumeOrderParts(serviceOrderId: string, quantitiesUsed: ReadonlyMap<string, number>): Promise<void> {
    await this.unitOfWork.run(async () => {
      for (const part of await this.parts.listWithOpenReservationsForOrder(serviceOrderId)) {
        part.consumeForOrder(serviceOrderId, quantitiesUsed, this.clock.now());
      }
    });
  }

  async releaseOrderReservations(serviceOrderId: string): Promise<void> {
    await this.unitOfWork.run(async () => {
      for (const part of await this.parts.listWithOpenReservationsForOrder(serviceOrderId)) {
        part.releaseForOrder(serviceOrderId, this.clock.now());
      }
    });
  }

  private async change(partId: string, action: (part: Part) => void): Promise<void> {
    await this.unitOfWork.run(async () => {
      const part = await this.parts.get(partId);
      if (!part) {
        throw PartErrors.notFound();
      }
      action(part);
    });
  }
}

/** Traductor de eventos de dominio a eventos de integración (InventoryIntegrationEvents en .NET). */
export function toIntegrationMessage(domainEvent: DomainEvent): IntegrationMessage | null {
  const e = domainEvent as InventoryDomainEvent;
  switch (e.type) {
    case 'PartReserved':
      return InventoryEvents.partReserved({
        serviceOrderId: e.serviceOrderId,
        partUsageId: e.partUsageId,
        reservationId: e.reservationId,
        partId: e.partId,
        partCode: e.partCode,
        partName: e.partName,
        quantity: e.quantity,
        unitPrice: e.unitPrice,
      });
    case 'PartReservationPending':
      return InventoryEvents.partReservationPending({
        serviceOrderId: e.serviceOrderId,
        partUsageId: e.partUsageId,
        reservationId: e.reservationId,
        partId: e.partId,
        partCode: e.partCode,
        partName: e.partName,
        quantity: e.quantity,
        available: e.available,
        unitPrice: e.unitPrice,
      });
    case 'PartConsumed':
      return InventoryEvents.partConsumed({
        serviceOrderId: e.serviceOrderId,
        partUsageId: e.partUsageId,
        reservationId: e.reservationId,
        partId: e.partId,
        quantity: e.quantity,
      });
    case 'PartReservationReleased':
      return InventoryEvents.partReservationReleased({
        serviceOrderId: e.serviceOrderId,
        partUsageId: e.partUsageId,
        reservationId: e.reservationId,
        partId: e.partId,
        quantity: e.quantity,
      });
    case 'LowStockDetected':
      return InventoryEvents.lowStockDetected({
        partId: e.partId,
        partCode: e.partCode,
        partName: e.partName,
        available: e.available,
        minimumStock: e.minimumStock,
      });
    default:
      return null;
  }
}
