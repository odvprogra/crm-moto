import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DataSource, type EntitySchema } from 'typeorm';
import type { ServiceConfig } from './config.js';
import { log } from './context.js';

/** Conexión a PostgreSQL. TypeORM solo escribe agregados; las lecturas van con SQL directo. */
export async function connectDatabase(config: ServiceConfig, entities: EntitySchema[]): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: config.database.host,
    port: config.database.port,
    database: config.database.name,
    username: config.database.username,
    password: config.database.password,
    entities,
    synchronize: false,
    logging: false,
  });

  const maxAttempts = 10;
  for (let attempt = 1; ; attempt++) {
    try {
      await dataSource.initialize();
      return dataSource;
    } catch (error) {
      if (attempt >= maxAttempts) {
        throw error;
      }
      log.warn(`Database not ready (attempt ${attempt}/${maxAttempts}). Retrying in 3 seconds.`);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

/**
 * Migraciones en SQL al estilo Flyway: V<n>__<descripcion>.sql, cada una en su transacción y
 * registrada en schema_migrations. Así no dependen del ORM y se leen fácil.
 */
export async function migrate(dataSource: DataSource, directory: string): Promise<void> {
  await dataSource.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      applied_at  timestamp with time zone NOT NULL DEFAULT now()
    )`);
  const applied = new Set<number>(
    ((await dataSource.query('SELECT version FROM schema_migrations')) as { version: number }[]).map((r) => r.version),
  );

  const files = readdirSync(directory)
    .map((file) => ({ file, match: /^V(\d+)__(.+)\.sql$/.exec(file) }))
    .filter((f): f is { file: string; match: RegExpExecArray } => f.match !== null)
    .map(({ file, match }) => ({ file, version: Number(match[1]), description: match[2]!.replace(/_/g, ' ') }))
    .sort((a, b) => a.version - b.version);

  for (const migration of files) {
    if (applied.has(migration.version)) {
      continue;
    }
    const sql = readFileSync(path.join(directory, migration.file), 'utf8');
    await dataSource.transaction(async (manager) => {
      await manager.query(sql);
      await manager.query('INSERT INTO schema_migrations (version, description) VALUES ($1, $2)', [
        migration.version,
        migration.description,
      ]);
    });
    log.info(`Applied migration V${migration.version} ${migration.description}`);
  }
}

/** Los numeric de PostgreSQL llegan como texto; en la API viajan como número. */
export const decimalTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

export const toNumber = (value: unknown): number => (value === null || value === undefined ? 0 : Number(value));

/** Resultado de un SELECT count(*)::int AS count. */
export const countOf = (rows: unknown): number => Number((rows as { count?: number }[])[0]?.count ?? 0);
