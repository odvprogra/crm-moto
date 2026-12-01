import { EntitySchema, In, type EntityManager } from 'typeorm';
import { Part, PartCode, StockMovement, StockReservation } from '../domain/part.js';
import type { AggregateRoot } from '../domain/shared/domain.js';
import type { PartDetailDto, PartDto, PartQueries, PartRepository } from '../application/parts.js';
import { likePattern, pagedList, type PageRequest, type PagedList } from '../application/shared/application.js';
import { countOf, decimalTransformer, toNumber } from './shared/database.js';
import type { Persister, TypeOrmUnitOfWork } from './shared/unit-of-work.js';

/*
 * Mapeo de TypeORM con EntitySchema: las clases del dominio no llevan decoradores (regla 2).
 * Las tablas son las mismas que creó la versión .NET.
 */

const id = { type: 'uuid' as const, primary: true };
const timestamp = { type: 'timestamp with time zone' as const };

export const PartSchema = new EntitySchema<Part>({
  name: 'Part',
  target: Part,
  tableName: 'parts',
  columns: {
    id,
    code: {
      type: 'varchar',
      length: 30,
      transformer: { to: (code: PartCode) => code.value, from: (value: string) => PartCode.create(value) },
    },
    name: { type: 'varchar', length: 120 },
    unitPrice: { name: 'unit_price', type: 'numeric', precision: 12, scale: 2, transformer: decimalTransformer },
    stock: { type: 'integer' },
    reserved: { type: 'integer' },
    minimumStock: { name: 'minimum_stock', type: 'integer' },
    rowVersion: { name: 'row_version', type: 'integer' },
    createdAt: { name: 'created_at', ...timestamp },
    updatedAt: { name: 'updated_at', ...timestamp },
  },
});

export const StockReservationSchema = new EntitySchema<StockReservation>({
  name: 'StockReservation',
  target: StockReservation,
  tableName: 'stock_reservations',
  columns: {
    id,
    partId: { name: 'part_id', type: 'uuid' },
    serviceOrderId: { name: 'service_order_id', type: 'uuid' },
    partUsageId: { name: 'part_usage_id', type: 'uuid' },
    quantity: { type: 'integer' },
    quantityConsumed: { name: 'quantity_consumed', type: 'integer' },
    status: { type: 'varchar', length: 20 },
    createdAt: { name: 'created_at', ...timestamp },
    activatedAt: { name: 'activated_at', ...timestamp, nullable: true },
    closedAt: { name: 'closed_at', ...timestamp, nullable: true },
  },
});

export const StockMovementSchema = new EntitySchema<StockMovement>({
  name: 'StockMovement',
  target: StockMovement,
  tableName: 'stock_movements',
  columns: {
    id,
    partId: { name: 'part_id', type: 'uuid' },
    type: { type: 'varchar', length: 10 },
    quantity: { type: 'integer' },
    reference: { type: 'varchar', length: 120 },
    createdAt: { name: 'created_at', ...timestamp },
  },
});

export const inventoryEntities = [PartSchema, StockReservationSchema, StockMovementSchema];

/**
 * Repositorio de escritura. El repuesto se bloquea (FOR UPDATE) al cargarlo para modificarlo, así dos
 * mensajes que reservan el mismo repuesto no se pisan.
 */
export class TypeOrmPartRepository implements PartRepository, Persister {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {}

  private get manager(): EntityManager {
    return this.unitOfWork.manager;
  }

  async get(partId: string): Promise<Part | null> {
    const tracked = this.unitOfWork.tracked(Part, partId);
    if (tracked) {
      return tracked;
    }
    const part = await this.manager.findOne(PartSchema, { where: { id: partId }, lock: { mode: 'pessimistic_write' } });
    if (!part) {
      return null;
    }
    part.reservations = await this.manager.find(StockReservationSchema, {
      where: { partId, status: In(['pending', 'active']) },
      order: { createdAt: 'ASC' },
    });
    part.movements = [];
    this.unitOfWork.track(part);
    return part;
  }

  async listWithOpenReservationsForOrder(serviceOrderId: string): Promise<Part[]> {
    const rows = (await this.manager.query(
      `SELECT DISTINCT part_id FROM stock_reservations WHERE service_order_id = $1 AND status IN ('pending', 'active') ORDER BY part_id`,
      [serviceOrderId],
    )) as { part_id: string }[];
    const parts: Part[] = [];
    for (const row of rows) {
      const part = await this.get(row.part_id);
      if (part) {
        parts.push(part);
      }
    }
    return parts;
  }

  async codeExists(code: PartCode): Promise<boolean> {
    const rows = (await this.manager.query('SELECT 1 FROM parts WHERE code = $1 LIMIT 1', [code.value])) as unknown[];
    return rows.length > 0;
  }

  add(part: Part): void {
    this.unitOfWork.track(part);
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const part = aggregate as Part;
    await manager.save(PartSchema, part);
    if (part.reservations.length > 0) {
      await manager.save(StockReservationSchema, part.reservations);
    }
    if (part.movements.length > 0) {
      await manager.insert(StockMovementSchema, part.movements);
      part.movements = [];
    }
  }
}

interface PartRow {
  id: string;
  code: string;
  name: string;
  unit_price: string;
  stock: number;
  reserved: number;
  minimum_stock: number;
  created_at: Date;
  updated_at: Date;
}

const toPartDto = (r: PartRow): PartDto => ({
  id: r.id,
  code: r.code,
  name: r.name,
  unitPrice: toNumber(r.unit_price),
  stock: r.stock,
  reserved: r.reserved,
  available: r.stock - r.reserved,
  minimumStock: r.minimum_stock,
  isLowStock: r.stock - r.reserved < r.minimum_stock,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const COLUMNS = 'id, code, name, unit_price, stock, reserved, minimum_stock, created_at, updated_at';

/** Lecturas con SQL directo (el equivalente a Dapper): devuelven DTOs. */
export class SqlPartQueries implements PartQueries {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {}

  async list(page: PageRequest, search: string | null, lowStockOnly: boolean): Promise<PagedList<PartDto>> {
    const filter = `
      WHERE ($1::text IS NULL OR code ILIKE $1 OR name ILIKE $1)
        AND ($2 = false OR stock - reserved < minimum_stock)`;
    const params = [likePattern(search), lowStockOnly];
    const manager = this.unitOfWork.manager;
    const count = countOf(await manager.query(`SELECT count(*)::int AS count FROM parts ${filter}`, params));
    const rows = (await manager.query(`SELECT ${COLUMNS} FROM parts ${filter} ORDER BY name LIMIT $3 OFFSET $4`, [
      ...params,
      page.size,
      page.offset,
    ])) as PartRow[];
    return pagedList(rows.map(toPartDto), page, count);
  }

  async get(partId: string): Promise<PartDetailDto | null> {
    const manager = this.unitOfWork.manager;
    const [part] = (await manager.query(`SELECT ${COLUMNS} FROM parts WHERE id = $1`, [partId])) as PartRow[];
    if (!part) {
      return null;
    }
    const reservations = (await manager.query(
      `SELECT id, service_order_id, part_usage_id, quantity, quantity_consumed, status, created_at
       FROM stock_reservations WHERE part_id = $1 AND status IN ('pending', 'active') ORDER BY created_at`,
      [partId],
    )) as {
      id: string;
      service_order_id: string;
      part_usage_id: string;
      quantity: number;
      quantity_consumed: number;
      status: string;
      created_at: Date;
    }[];
    const movements = (await manager.query(
      `SELECT id, type, quantity, reference, created_at FROM stock_movements WHERE part_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [partId],
    )) as { id: string; type: string; quantity: number; reference: string; created_at: Date }[];

    return {
      part: toPartDto(part),
      openReservations: reservations.map((r) => ({
        id: r.id,
        serviceOrderId: r.service_order_id,
        partUsageId: r.part_usage_id,
        quantity: r.quantity,
        quantityConsumed: r.quantity_consumed,
        status: r.status,
        createdAt: r.created_at,
      })),
      recentMovements: movements.map((m) => ({
        id: m.id,
        type: m.type,
        quantity: m.quantity,
        reference: m.reference,
        createdAt: m.created_at,
      })),
    };
  }
}
