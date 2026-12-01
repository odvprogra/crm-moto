import type { DataSource } from 'typeorm';
import { Part } from '../domain/part.js';
import {
  WorkshopMessages,
  type PartRequested,
  type ServiceCompleted,
  type ServiceOrderCancelled,
} from '../application/contracts.js';
import { PartService, toIntegrationMessage, type PartQueries } from '../application/parts.js';
import { systemClock } from '../application/shared/application.js';
import { TypeOrmPartRepository, SqlPartQueries, inventoryEntities } from './persistence.js';
import type { ServiceConfig } from './shared/config.js';
import { log } from './shared/context.js';
import { connectDatabase, countOf, migrate } from './shared/database.js';
import { RabbitConsumers } from './shared/messaging/consumers.js';
import { OutboxMessageBus, OutboxPublisher } from './shared/messaging/outbox.js';
import { RabbitConnection } from './shared/messaging/rabbit.js';
import { TypeOrmUnitOfWork } from './shared/unit-of-work.js';

export interface InventoryApp {
  dataSource: DataSource;
  parts: PartService;
  partQueries: PartQueries;
  start(): void;
  stop(): Promise<void>;
}

/** Raíz de composición: arma los casos de uso con sus puertos y registra las colas del servicio. */
export async function createInventory(config: ServiceConfig): Promise<InventoryApp> {
  const dataSource = await connectDatabase(config, inventoryEntities);
  await migrate(dataSource, config.migrationsDir);

  const unitOfWork = new TypeOrmUnitOfWork(dataSource);
  const repository = new TypeOrmPartRepository(unitOfWork);
  unitOfWork.registerPersister(Part, repository);

  const bus = new OutboxMessageBus(unitOfWork, config.serviceName);
  unitOfWork.onDomainEvent(async (event) => {
    const message = toIntegrationMessage(event);
    if (message) {
      await bus.publish(message);
    }
  });

  const parts = new PartService(repository, unitOfWork, systemClock);
  const partQueries = new SqlPartQueries(unitOfWork);

  if (config.seedDemoData) {
    await seedDemoParts(dataSource, parts);
  }

  // Mismos nombres de cola que la versión .NET: al reemplazarla no se pierden mensajes.
  const rabbit = new RabbitConnection(config);
  const consumers = new RabbitConsumers(rabbit, unitOfWork, [
    {
      queue: 'inventory-part-requested',
      messageType: WorkshopMessages.partRequested,
      handle: async (message) => {
        const m = message as unknown as PartRequested;
        await parts.reserve(m.serviceOrderId, m.partUsageId, m.partId, m.quantity);
      },
    },
    {
      queue: 'inventory-service-completed',
      messageType: WorkshopMessages.serviceCompleted,
      handle: async (message) => {
        const m = message as unknown as ServiceCompleted;
        await parts.consumeOrderParts(m.serviceOrderId, new Map((m.parts ?? []).map((p) => [p.partUsageId, p.quantityUsed])));
      },
    },
    {
      queue: 'inventory-service-order-cancelled',
      messageType: WorkshopMessages.serviceOrderCancelled,
      handle: async (message) => {
        const m = message as unknown as ServiceOrderCancelled;
        await parts.releaseOrderReservations(m.serviceOrderId);
      },
    },
  ]);
  const publisher = new OutboxPublisher(dataSource, rabbit, config.serviceName);

  return {
    dataSource,
    parts,
    partQueries,
    start() {
      consumers.start();
      publisher.start();
      rabbit.start();
    },
    async stop() {
      publisher.stop();
      await rabbit.stop();
      await dataSource.destroy();
    },
  };
}

/** Repuestos de ejemplo para desarrollo (Seed__DemoData). Solo si la tabla está vacía. */
async function seedDemoParts(dataSource: DataSource, parts: PartService): Promise<void> {
  if (countOf(await dataSource.query('SELECT count(*)::int AS count FROM parts')) > 0) {
    return;
  }
  const demo: [string, string, number, number, number][] = [
    ['ACE-10W40', 'Aceite 10W-40 (1 litro)', 85, 10, 40],
    ['FIL-ACE-01', 'Filtro de aceite', 45, 8, 25],
    ['FIL-AIR-01', 'Filtro de aire', 70, 4, 3],
    ['PAS-FRE-DEL', 'Pastillas de freno delanteras', 120, 5, 15],
    ['PAS-FRE-TRA', 'Pastillas de freno traseras', 110, 5, 12],
    ['BUJ-NGK-01', 'Bujía NGK', 35, 10, 30],
    ['KIT-ARR-01', 'Kit de arrastre (cadena y piñones)', 650, 2, 4],
    ['LLA-DEL-17', 'Llanta delantera 17 pulgadas', 480, 2, 6],
  ];
  for (const [code, name, unitPrice, minimumStock, initialStock] of demo) {
    await parts.register({ code, name, unitPrice, minimumStock, initialStock });
  }
  log.info(`Seeded ${demo.length} demo parts`);
}
