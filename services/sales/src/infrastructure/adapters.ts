import type { PaymentMethod, SimulatedPayment } from '../domain/sales.js';
import type { Actor, CatalogUnit, MotorcycleCatalog, PaymentSimulator } from '../application/ports.js';
import type { QuotationService } from '../application/quotations.js';
import type { SalesProcessService } from '../application/sales-process.js';
import { log } from './shared/context.js';

/** Consulta síncrona a Motorcycle (precio y estado de la unidad al cotizar), con el token del usuario. */
export class HttpMotorcycleCatalog implements MotorcycleCatalog {
  constructor(private readonly baseUrl: string) {}

  async getUnit(unitId: string, actor: Actor): Promise<CatalogUnit | null> {
    const response = await fetch(`${this.baseUrl.replace(/\/+$/, '')}/api/v1/motorcycles/${encodeURIComponent(unitId)}`, {
      headers: actor.authorization ? { Authorization: actor.authorization } : {},
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Motorcycle service answered ${response.status}.`);
    }
    const unit = (await response.json()) as {
      id: string;
      identifier: string;
      description: string;
      color: string;
      price: number | null;
      status: string;
    };
    return { id: unit.id, identifier: unit.identifier, description: unit.description, color: unit.color, price: Number(unit.price ?? 0), status: unit.status };
  }
}

// Pago simulado: una estrategia por medio de pago.

interface PaymentMethodStrategy {
  readonly method: PaymentMethod;
  process(reference: string | null, amount: number): SimulatedPayment;
}

const stamp = (date: Date) => date.toISOString().replace(/[-:T]/g, '').slice(0, 14);

const cash: PaymentMethodStrategy = {
  method: 'cash',
  process: () => ({ method: 'cash', reference: `EFE-${stamp(new Date())}`, approved: true, message: 'Pago en efectivo registrado.' }),
};

const transfer: PaymentMethodStrategy = {
  method: 'transfer',
  process: (reference) =>
    reference === null || reference.trim() === ''
      ? { method: 'transfer', reference: '', approved: false, message: 'Indica el número de la transferencia bancaria.' }
      : { method: 'transfer', reference: reference.trim(), approved: true, message: 'Transferencia verificada (simulado).' },
};

const card: PaymentMethodStrategy = {
  method: 'card',
  process: (reference) => {
    const lastDigits = (reference ?? '').trim();
    if (!/^\d{4}$/.test(lastDigits)) {
      return { method: 'card', reference: '', approved: false, message: 'Indica los 4 últimos dígitos de la tarjeta.' };
    }
    return lastDigits === '0000'
      ? { method: 'card', reference: `****${lastDigits}`, approved: false, message: 'La tarjeta fue rechazada (simulado). Prueba con otro medio de pago.' }
      : { method: 'card', reference: `****${lastDigits}`, approved: true, message: 'Pago con tarjeta aprobado (simulado).' };
  },
};

export class StrategyPaymentSimulator implements PaymentSimulator {
  private readonly strategies = new Map<PaymentMethod, PaymentMethodStrategy>([cash, transfer, card].map((s) => [s.method, s]));

  process(method: PaymentMethod, reference: string | null, amount: number): SimulatedPayment {
    return this.strategies.get(method)!.process(reference, amount);
  }
}

/** Cada minuto vence las reservas de más de 48 h y las cotizaciones de más de 7 días (R2 y R5). */
export class ExpirationWorker {
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly salesProcess: SalesProcessService,
    private readonly quotations: QuotationService,
    private readonly intervalSeconds: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => void this.tick(), Math.max(5, this.intervalSeconds) * 1000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async tick(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      const reservations = await this.salesProcess.expireDueReservations();
      const quotations = await this.quotations.expireDue();
      if (reservations + quotations > 0) {
        log.info(`Expired ${reservations} reservations and ${quotations} quotations`);
      }
    } catch (error) {
      log.error('Expiration check failed', error);
    } finally {
      this.busy = false;
    }
  }
}
