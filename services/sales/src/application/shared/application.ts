import type { AggregateRoot } from '../../domain/shared/domain.js';

/** Error de aplicación con código estable; la API lo traduce a ProblemDetails. */
export abstract class AppError extends Error {
  abstract readonly status: number;

  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly status = 404;
}

export class ConflictError extends AppError {
  readonly status = 409;
}

export class ForbiddenError extends AppError {
  readonly status = 403;
}

export class UnauthorizedError extends AppError {
  readonly status = 401;
}

export interface FieldError {
  field: string;
  message: string;
}

/** Datos de entrada inválidos: 400 con la lista de campos, como FluentValidation en .NET. */
export class ValidationError extends AppError {
  readonly status = 400;

  constructor(readonly errors: FieldError[]) {
    super('validation_failed', 'Datos inválidos');
  }
}

/** Arma la lista de errores de validación y la lanza si hay alguno. */
export class Validator {
  private readonly errors: FieldError[] = [];

  check(condition: boolean, field: string, message: string): this {
    if (!condition) {
      this.errors.push({ field, message });
    }
    return this;
  }

  throwIfInvalid(): void {
    if (this.errors.length > 0) {
      throw new ValidationError(this.errors);
    }
  }
}

export const isBlank = (value: string | null | undefined): boolean => value === null || value === undefined || value.trim() === '';

// Paginación con las mismas reglas que el resto de MotoFlow.
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export class PageRequest {
  private constructor(
    readonly page: number,
    readonly size: number,
  ) {}

  static of(page?: number | null, size?: number | null): PageRequest {
    const safePage = Math.max(0, page ?? 0);
    const safeSize = Math.min(Math.max(size ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
    return new PageRequest(safePage, safeSize);
  }

  get offset(): number {
    return this.page * this.size;
  }
}

export interface PagedList<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export function pagedList<T>(items: T[], request: PageRequest, totalItems: number): PagedList<T> {
  return { items, page: request.page, size: request.size, totalItems, totalPages: Math.ceil(totalItems / request.size) };
}

/** Mensaje de integración listo para el outbox. `type` es el exchange en RabbitMQ (§5.1). */
export interface IntegrationMessage {
  /** Por ejemplo "MotoFlow.Contracts.Inventory:PartReserved". */
  readonly type: string;
  readonly kind: 'event' | 'command';
  /** Cola destino de un comando; los eventos van al exchange del tipo. */
  readonly destination?: string;
  readonly payload: Record<string, unknown>;
}

/** Publica mensajes de integración a través del outbox, dentro de la transacción en curso. */
export interface MessageBus {
  publish(message: IntegrationMessage): Promise<void>;
}

/**
 * Transacción de negocio. Lo que se carga o agrega con los repositorios queda registrado; al terminar
 * se despachan sus eventos de dominio, se guarda todo y se escribe el outbox, en una sola transacción.
 */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
  track(aggregate: AggregateRoot): void;
}

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** Quién hace la petición, según el JWT. */
export interface CurrentUser {
  userId: string;
  name: string;
  roles: string[];
}

export const Roles = {
  Admin: 'Admin',
  Sales: 'Sales',
  Receptionist: 'Receptionist',
  Technician: 'Technician',
  WorkshopManager: 'WorkshopManager',
} as const;

export const ALL_ROLES = Object.values(Roles);

/** Escapa un texto para usarlo en ILIKE, como Sql.Like en .NET. */
export function likePattern(search: string | null | undefined): string | null {
  if (isBlank(search)) {
    return null;
  }
  const escaped = search!.trim().replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
  return `%${escaped}%`;
}
