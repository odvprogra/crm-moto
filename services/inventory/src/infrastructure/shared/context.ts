import { AsyncLocalStorage } from 'node:async_hooks';
import { EMPTY_ID, newId } from '../../domain/shared/domain.js';

/** Datos de la petición o del mensaje en curso: correlación (para los logs y los mensajes salientes). */
interface RequestContext {
  correlationId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithCorrelation<T>(correlationId: string | null | undefined, work: () => T): T {
  const valid = correlationId && correlationId !== EMPTY_ID ? correlationId : newId();
  return storage.run({ correlationId: valid }, work);
}

export function currentCorrelationId(): string {
  return storage.getStore()?.correlationId ?? newId();
}

/** Logger de una línea con la correlación, parecido al de los servicios .NET. */
export const log = {
  info: (message: string) => write('INFO ', message),
  warn: (message: string) => write('WARN ', message),
  error: (message: string, error?: unknown) =>
    write('ERROR', error instanceof Error ? `${message}: ${error.stack ?? error.message}` : message),
};

function write(level: string, message: string): void {
  const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const correlation = storage.getStore()?.correlationId ?? '';
  const line = `${time} ${level} [${correlation}] ${message}`;
  if (level.startsWith('ERROR')) {
    console.error(line);
  } else {
    console.log(line);
  }
}
