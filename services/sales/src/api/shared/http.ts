import type { NextFunction, Request, Response } from 'express';
import { NotFoundError, ValidationError } from '../../application/shared/application.js';
import { currentCorrelationId, runWithCorrelation } from '../../infrastructure/shared/context.js';
import { MalformedRequestError } from './problem-details.js';

export const CORRELATION_HEADER = 'X-Correlation-Id';

/** X-Correlation-Id: se toma de la petición (o se genera) y se devuelve en la respuesta y en los logs. */
export function correlationMiddleware(request: Request, response: Response, next: NextFunction): void {
  const incoming = request.header(CORRELATION_HEADER);
  const valid = incoming && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(incoming) ? incoming : null;
  // runWithCorrelation genera uno nuevo si no vino ninguno válido.
  runWithCorrelation(valid, () => {
    response.setHeader(CORRELATION_HEADER, currentCorrelationId());
    next();
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id de ruta que no es un UUID se trata como recurso inexistente, como {id:guid} en .NET. */
export function routeId(value: string): string {
  if (!UUID.test(value)) {
    throw new NotFoundError('not_found', 'El recurso no existe.');
  }
  return value.toLowerCase();
}

/** Parámetros de consulta con el mismo comportamiento que el binding de ASP.NET. */
export const query = {
  int(value: unknown, name: string): number | null {
    if (value === undefined || value === '') {
      return null;
    }
    const parsed = Number(value);
    if (typeof value !== 'string' || !/^-?\d+$/.test(value) || !Number.isSafeInteger(parsed)) {
      throw new ValidationError([{ field: name, message: 'El valor no es válido.' }]);
    }
    return parsed;
  },

  bool(value: unknown, name: string): boolean | null {
    if (value === undefined || value === '') {
      return null;
    }
    if (typeof value === 'string' && /^(true|false)$/i.test(value)) {
      return value.toLowerCase() === 'true';
    }
    throw new ValidationError([{ field: name, message: 'El valor no es válido.' }]);
  },

  text(value: unknown): string | null {
    return typeof value === 'string' && value !== '' ? value : null;
  },

  uuid(value: unknown, name: string): string | null {
    if (value === undefined || value === '') {
      return null;
    }
    if (typeof value !== 'string' || !UUID.test(value)) {
      throw new ValidationError([{ field: name, message: 'El valor no es válido.' }]);
    }
    return value.toLowerCase();
  },
};

/**
 * Lectura estricta del cuerpo JSON, como System.Text.Json: un campo que falta toma su valor por
 * defecto y un tipo equivocado responde 400 "malformed_json".
 */
export class JsonBody {
  private constructor(private readonly data: Record<string, unknown>) {}

  static of(raw: unknown): JsonBody {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new MalformedRequestError();
    }
    return new JsonBody(raw as Record<string, unknown>);
  }

  /** Cuerpo opcional: si no vino nada, todos los campos quedan vacíos. */
  static optional(raw: unknown): JsonBody {
    return raw === undefined || raw === null || (typeof raw === 'object' && Object.keys(raw as object).length === 0)
      ? new JsonBody({})
      : JsonBody.of(raw);
  }

  /** Valor de un enum en snake_case ("walk_in"); si falta, el valor por defecto, como en .NET. */
  enum<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
    return this.optionalEnum(name, allowed) ?? fallback;
  }

  optionalEnum<T extends string>(name: string, allowed: readonly T[]): T | null {
    const value = this.text(name);
    if (value === null) {
      return null;
    }
    const normalized = value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
    if (!(allowed as readonly string[]).includes(normalized)) {
      throw new MalformedRequestError();
    }
    return normalized as T;
  }

  private get(name: string): unknown {
    return this.data[name];
  }

  /** Texto o null. */
  text(name: string): string | null {
    const value = this.get(name);
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value !== 'string') {
      throw new MalformedRequestError();
    }
    return value;
  }

  /** Número; si falta, 0 (como un decimal o int no anulable en .NET). */
  number(name: string): number {
    return this.optionalNumber(name) ?? 0;
  }

  optionalNumber(name: string): number | null {
    const value = this.get(name);
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new MalformedRequestError();
    }
    return value;
  }

  /** Entero; si falta, 0. Un decimal donde va un entero es un cuerpo inválido. */
  int(name: string): number {
    return this.optionalInt(name) ?? 0;
  }

  optionalInt(name: string): number | null {
    const value = this.optionalNumber(name);
    if (value !== null && !Number.isInteger(value)) {
      throw new MalformedRequestError();
    }
    return value;
  }

  bool(name: string): boolean {
    return this.optionalBool(name) ?? false;
  }

  optionalBool(name: string): boolean | null {
    const value = this.get(name);
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value !== 'boolean') {
      throw new MalformedRequestError();
    }
    return value;
  }

  optionalUuid(name: string): string | null {
    const value = this.text(name);
    if (value === null) {
      return null;
    }
    if (!UUID.test(value)) {
      throw new MalformedRequestError();
    }
    return value.toLowerCase();
  }

  uuid(name: string): string {
    return this.optionalUuid(name) ?? '00000000-0000-0000-0000-000000000000';
  }

  optionalDate(name: string): Date | null {
    const value = this.text(name);
    if (value === null) {
      return null;
    }
    const parsed = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw new MalformedRequestError();
    }
    return parsed;
  }

  child(name: string): JsonBody | null {
    const value = this.get(name);
    if (value === undefined || value === null) {
      return null;
    }
    return JsonBody.of(value);
  }

  list(name: string): JsonBody[] {
    const value = this.get(name);
    if (value === undefined || value === null) {
      return [];
    }
    if (!Array.isArray(value)) {
      throw new MalformedRequestError();
    }
    return value.map((item) => JsonBody.of(item));
  }
}
