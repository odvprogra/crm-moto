import { AsyncLocalStorage } from 'node:async_hooks';
import type { DataSource, EntityManager } from 'typeorm';
import type { AggregateRoot, DomainEvent } from '../../domain/shared/domain.js';
import type { UnitOfWork } from '../../application/shared/application.js';

/** Sabe guardar un tipo de agregado (con sus hijos) usando el EntityManager de la transacción. */
export interface Persister {
  persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void>;
}

export type DomainEventHandler = (event: DomainEvent) => Promise<void>;

interface Transaction {
  manager: EntityManager;
  aggregates: Set<AggregateRoot>;
}

const MAX_DISPATCH_ROUNDS = 10;

/**
 * Unidad de trabajo sobre TypeORM. Mientras dura `run`, los repositorios usan el mismo EntityManager.
 * Al terminar: se despachan los eventos de dominio (los de integración van al outbox), se guardan los
 * agregados registrados y se confirma todo junto. Si algo falla, no queda nada a medias.
 */
export class TypeOrmUnitOfWork implements UnitOfWork {
  private readonly storage = new AsyncLocalStorage<Transaction>();
  private readonly persisters = new Map<Function, Persister>();
  private readonly handlers: DomainEventHandler[] = [];

  constructor(private readonly dataSource: DataSource) {}

  registerPersister(type: Function, persister: Persister): void {
    this.persisters.set(type, persister);
  }

  onDomainEvent(handler: DomainEventHandler): void {
    this.handlers.push(handler);
  }

  /** EntityManager de la transacción en curso, o el general si no hay ninguna (solo lecturas). */
  get manager(): EntityManager {
    return this.storage.getStore()?.manager ?? this.dataSource.manager;
  }

  get inTransaction(): boolean {
    return this.storage.getStore() !== undefined;
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.storage.getStore()) {
      return work();
    }
    return this.dataSource.transaction(async (manager) => {
      const transaction: Transaction = { manager, aggregates: new Set() };
      return this.storage.run(transaction, async () => {
        const result = await work();
        await this.dispatchDomainEvents(transaction);
        for (const aggregate of transaction.aggregates) {
          await this.persisterFor(aggregate).persist(manager, aggregate);
        }
        return result;
      });
    });
  }

  track(aggregate: AggregateRoot): void {
    const transaction = this.storage.getStore();
    if (!transaction) {
      throw new Error('Aggregates can only be tracked inside a unit of work.');
    }
    transaction.aggregates.add(aggregate);
  }

  /**
   * Mapa de identidad: si el agregado ya se cargó en esta transacción, devuelve esa misma instancia
   * (con sus cambios sin guardar), como hace EF Core con las entidades que sigue.
   */
  tracked<T extends AggregateRoot>(type: abstract new (...args: never[]) => T, id: string): T | undefined {
    const transaction = this.storage.getStore();
    if (!transaction) {
      return undefined;
    }
    for (const aggregate of transaction.aggregates) {
      if (aggregate instanceof type && aggregate.id === id) {
        return aggregate;
      }
    }
    return undefined;
  }

  private async dispatchDomainEvents(transaction: Transaction): Promise<void> {
    for (let round = 0; round < MAX_DISPATCH_ROUNDS; round++) {
      const events = [...transaction.aggregates].flatMap((aggregate) => aggregate.pullDomainEvents());
      if (events.length === 0) {
        return;
      }
      for (const event of events) {
        for (const handler of this.handlers) {
          await handler(event);
        }
      }
    }
    throw new Error('Domain events kept producing new events after several rounds.');
  }

  private persisterFor(aggregate: AggregateRoot): Persister {
    const persister = this.persisters.get(aggregate.constructor);
    if (!persister) {
      throw new Error(`No persister registered for ${aggregate.constructor.name}.`);
    }
    return persister;
  }
}
