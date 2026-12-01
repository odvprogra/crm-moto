import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Regla de dependencias (CLAUDE.md, reglas 2 y 12): api → application → domain, e infrastructure
 * implementa los puertos. El dominio no importa nada externo y la aplicación no conoce ni Nest ni TypeORM.
 */
const root = path.dirname(fileURLToPath(import.meta.url));

function files(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const full = path.join(directory, name);
    return statSync(full).isDirectory() ? files(full) : full.endsWith('.ts') && !full.endsWith('.test.ts') ? [full] : [];
  });
}

function imports(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(/(?:import|export)[^'"]*from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
}

describe('architecture', () => {
  it('the domain depends on nothing outside the domain', () => {
    for (const file of files(path.join(root, 'domain'))) {
      for (const target of imports(file)) {
        const allowed = target.startsWith('node:') || (target.startsWith('.') && !target.includes('application') && !target.includes('infrastructure') && !target.includes('api'));
        expect(allowed, `${path.relative(root, file)} imports ${target}`).toBe(true);
      }
    }
  });

  it('the application layer knows neither the framework nor the database', () => {
    for (const file of files(path.join(root, 'application'))) {
      for (const target of imports(file)) {
        const allowed = target.startsWith('node:') || (target.startsWith('.') && !target.includes('infrastructure') && !target.includes('/api'));
        expect(allowed, `${path.relative(root, file)} imports ${target}`).toBe(true);
      }
    }
  });
});
