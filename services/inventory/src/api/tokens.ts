/** Tokens de inyección: los casos de uso no llevan decoradores de Nest, se registran por valor. */
export const TOKENS = {
  config: 'motoflow:config',
  dataSource: 'motoflow:data-source',
  parts: 'inventory:parts',
  partQueries: 'inventory:part-queries',
} as const;
