import 'reflect-metadata';
import { Module, type DynamicModule } from '@nestjs/common';
import { createSales, type SalesApp } from '../infrastructure/sales.js';
import { loadConfig, type ServiceConfig } from '../infrastructure/shared/config.js';
import { log } from '../infrastructure/shared/context.js';
import { CustomersController } from './customers.controller.js';
import { OpportunitiesController, SellersController } from './opportunities.controller.js';
import { QuotationsController, ReservationsController, SalesController } from './sales.controller.js';
import { startHttp } from './shared/bootstrap.js';
import { HealthController } from './shared/health.controller.js';
import { TOKENS } from './tokens.js';

@Module({})
class SalesModule {
  static register(config: ServiceConfig, sales: SalesApp): DynamicModule {
    return {
      module: SalesModule,
      controllers: [
        HealthController,
        CustomersController,
        QuotationsController,
        ReservationsController,
        SalesController,
        OpportunitiesController,
        SellersController,
      ],
      providers: [
        { provide: TOKENS.config, useValue: config },
        { provide: TOKENS.dataSource, useValue: sales.dataSource },
        { provide: TOKENS.sales, useValue: sales },
      ],
    };
  }
}

/** Sales Service: clientes, oportunidades, cotizaciones, reservas y ventas (orquesta la saga de venta). */
async function main(): Promise<void> {
  const config = loadConfig('sales', { database: 'sales_db', username: 'sales_user' });
  const sales = await createSales(config);
  await startHttp(SalesModule.register(config, sales), config, 'Sales Service', () => sales.stop());
  sales.start();
}

main().catch((error) => {
  log.error('Sales Service failed to start', error);
  process.exit(1);
});
