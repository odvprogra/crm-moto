import type { DataSource } from 'typeorm';
import { Customer } from '../domain/customers.js';
import { Opportunity } from '../domain/opportunities.js';
import { Quotation } from '../domain/quotations.js';
import { Reservation } from '../domain/reservations.js';
import { Sale } from '../domain/sales.js';
import { Seller } from '../domain/sellers.js';
import {
  IncomingMessages,
  type MotorcycleReleased,
  type MotorcycleReservationRejected,
  type MotorcycleReserved,
  type MotorcycleSold,
  type OwnerAssigned,
  type UserDeactivated,
  type UserRegistered,
  type UserRoleChanged,
} from '../application/contracts.js';
import { CustomerService } from '../application/customers.js';
import { OpportunityService } from '../application/opportunities.js';
import { SalesPolicies, toIntegrationMessages } from '../application/policies.js';
import type { SalesSettings } from '../application/ports.js';
import type { SalesQueries } from '../application/queries.js';
import { QuotationService } from '../application/quotations.js';
import { SalesProcessService } from '../application/sales-process.js';
import { SellerSynchronization } from '../application/sellers.js';
import { systemClock } from '../application/shared/application.js';
import { ExpirationWorker, HttpMotorcycleCatalog, StrategyPaymentSimulator } from './adapters.js';
import {
  SqlCustomerRepository,
  SqlOpportunityRepository,
  SqlQuotationRepository,
  SqlReservationRepository,
  SqlSaleRepository,
  SqlSellerRepository,
  salesEntities,
} from './persistence.js';
import { SqlSalesQueries } from './queries.js';
import type { ServiceConfig } from './shared/config.js';
import { connectDatabase, migrate } from './shared/database.js';
import { RabbitConsumers } from './shared/messaging/consumers.js';
import { OutboxMessageBus, OutboxPublisher } from './shared/messaging/outbox.js';
import { RabbitConnection } from './shared/messaging/rabbit.js';
import { TypeOrmUnitOfWork } from './shared/unit-of-work.js';

export interface SalesApp {
  dataSource: DataSource;
  customers: CustomerService;
  opportunities: OpportunityService;
  quotations: QuotationService;
  salesProcess: SalesProcessService;
  queries: SalesQueries;
  start(): void;
  stop(): Promise<void>;
}

const number = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

/** Raíz de composición: arma los casos de uso con sus puertos y registra las colas del servicio. */
export async function createSales(config: ServiceConfig): Promise<SalesApp> {
  const dataSource = await connectDatabase(config, salesEntities);
  await migrate(dataSource, config.migrationsDir);

  const settings: SalesSettings = {
    quotationValidityDays: number('Sales__QuotationValidityDays', 7),
    reservationExpirationHours: number('Sales__ReservationExpirationHours', 48),
  };
  const clock = systemClock;

  const unitOfWork = new TypeOrmUnitOfWork(dataSource);
  const customers = new SqlCustomerRepository(unitOfWork);
  const sellers = new SqlSellerRepository(unitOfWork);
  const opportunities = new SqlOpportunityRepository(unitOfWork);
  const quotations = new SqlQuotationRepository(unitOfWork);
  const reservations = new SqlReservationRepository(unitOfWork);
  const sales = new SqlSaleRepository(unitOfWork);
  unitOfWork.registerPersister(Customer, customers);
  unitOfWork.registerPersister(Seller, sellers);
  unitOfWork.registerPersister(Opportunity, opportunities);
  unitOfWork.registerPersister(Quotation, quotations);
  unitOfWork.registerPersister(Reservation, reservations);
  unitOfWork.registerPersister(Sale, sales);

  // Eventos de dominio: primero las políticas internas, después la traducción a integración (outbox).
  const policies = new SalesPolicies(quotations, reservations, opportunities, clock);
  const bus = new OutboxMessageBus(unitOfWork, config.serviceName);
  unitOfWork.onDomainEvent((event) => policies.handle(event));
  unitOfWork.onDomainEvent(async (event) => {
    for (const message of toIntegrationMessages(event)) {
      await bus.publish(message);
    }
  });

  const catalog = new HttpMotorcycleCatalog(process.env.Services__Motorcycle || 'http://localhost:5103');
  const customerService = new CustomerService(customers, unitOfWork, clock);
  const opportunityService = new OpportunityService(customers, opportunities, sellers, unitOfWork, clock);
  const quotationService = new QuotationService(customers, quotations, opportunities, sellers, catalog, unitOfWork, settings, clock);
  const salesProcess = new SalesProcessService(
    reservations,
    quotations,
    customers,
    sales,
    sellers,
    new StrategyPaymentSimulator(),
    unitOfWork,
    settings,
    clock,
  );
  const sellerSync = new SellerSynchronization(sellers, unitOfWork, clock);
  const queries = new SqlSalesQueries(unitOfWork, clock);

  // Mismos nombres de cola que la versión .NET: al reemplazarla no se pierden mensajes.
  const rabbit = new RabbitConnection(config);
  const consumers = new RabbitConsumers(rabbit, unitOfWork, [
    {
      queue: 'sales-motorcycle-reserved',
      messageType: IncomingMessages.motorcycleReserved,
      handle: async (m) => salesProcess.activateReservation((m as unknown as MotorcycleReserved).reservationId),
    },
    {
      queue: 'sales-motorcycle-reservation-rejected',
      messageType: IncomingMessages.motorcycleReservationRejected,
      handle: async (m) => {
        const message = m as unknown as MotorcycleReservationRejected;
        await salesProcess.rejectReservation(message.reservationId, message.reason);
      },
    },
    {
      queue: 'sales-motorcycle-sold',
      messageType: IncomingMessages.motorcycleSold,
      handle: async (m) => salesProcess.registerUnitSold((m as unknown as MotorcycleSold).saleId),
    },
    {
      queue: 'sales-motorcycle-released',
      messageType: IncomingMessages.motorcycleReleased,
      handle: async (m) => {
        const message = m as unknown as MotorcycleReleased;
        await salesProcess.recordUnitReleased(message.reservationId ?? null, message.saleId ?? null);
      },
    },
    {
      queue: 'sales-owner-assigned',
      messageType: IncomingMessages.ownerAssigned,
      handle: async (m) => {
        const message = m as unknown as OwnerAssigned;
        if (message.saleId) {
          await salesProcess.recordOwnerAssigned(message.saleId);
        }
      },
    },
    {
      queue: 'sales-user-registered',
      messageType: IncomingMessages.userRegistered,
      handle: async (m) => {
        const message = m as unknown as UserRegistered;
        await sellerSync.sync(message.userId, message.fullName, message.roles ?? []);
      },
    },
    {
      queue: 'sales-user-role-changed',
      messageType: IncomingMessages.userRoleChanged,
      handle: async (m) => {
        const message = m as unknown as UserRoleChanged;
        await sellerSync.sync(message.userId, message.fullName, message.roles ?? []);
      },
    },
    {
      queue: 'sales-user-deactivated',
      messageType: IncomingMessages.userDeactivated,
      handle: async (m) => sellerSync.deactivate((m as unknown as UserDeactivated).userId),
    },
  ]);
  const publisher = new OutboxPublisher(dataSource, rabbit, config.serviceName);
  const expiration = new ExpirationWorker(salesProcess, quotationService, number('Sales__ExpirationCheckSeconds', 60));

  return {
    dataSource,
    customers: customerService,
    opportunities: opportunityService,
    quotations: quotationService,
    salesProcess,
    queries,
    start() {
      consumers.start();
      publisher.start();
      rabbit.start();
      expiration.start();
    },
    async stop() {
      expiration.stop();
      publisher.stop();
      await rabbit.stop();
      await dataSource.destroy();
    },
  };
}
