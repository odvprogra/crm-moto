import { readdirSync } from 'node:fs';
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const features = readdirSync('./src/features', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/components',
              from: ['./src/features', './src/app'],
              message: 'components/ es genérico: no conoce features ni rutas.',
            },
            {
              target: './src/lib',
              from: ['./src/features', './src/components', './src/app'],
              message: 'lib/ es infraestructura: no depende de la UI.',
            },
            {
              target: './src/features',
              from: './src/app',
              message: 'Las features no importan rutas; las rutas usan las features.',
            },
            ...features.map((feature) => ({
              target: `./src/features/${feature}`,
              from: './src/features',
              except: [`./${feature}`],
              message: 'Una feature no importa de otra. Lo compartido va a components/ o lib/.',
            })),
          ],
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'motos-crm-frontend-main/**']),
]);
