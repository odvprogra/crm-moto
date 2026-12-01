import 'reflect-metadata';
import { Module, type DynamicModule } from '@nestjs/common';
import { createInventory, type InventoryApp } from '../infrastructure/inventory.js';
import { loadConfig, type ServiceConfig } from '../infrastructure/shared/config.js';
import { log } from '../infrastructure/shared/context.js';
import { PartsController } from './parts.controller.js';
import { startHttp } from './shared/bootstrap.js';
import { HealthController } from './shared/health.controller.js';
import { TOKENS } from './tokens.js';

@Module({})
class InventoryModule {
  static register(config: ServiceConfig, inventory: InventoryApp): DynamicModule {
    return {
      module: InventoryModule,
      controllers: [HealthController, PartsController],
      providers: [
        { provide: TOKENS.config, useValue: config },
        { provide: TOKENS.dataSource, useValue: inventory.dataSource },
        { provide: TOKENS.parts, useValue: inventory.parts },
        { provide: TOKENS.partQueries, useValue: inventory.partQueries },
      ],
    };
  }
}

/** Inventory Service: repuestos, stock y reservas para las órdenes del taller. */
async function main(): Promise<void> {
  const config = loadConfig('inventory', { database: 'inventory_db', username: 'inventory_user' });
  const inventory = await createInventory(config);
  await startHttp(InventoryModule.register(config, inventory), config, 'Inventory Service', () => inventory.stop());
  inventory.start();
}

main().catch((error) => {
  log.error('Inventory Service failed to start', error);
  process.exit(1);
});
