/**
 * Configuración desde variables de entorno con los mismos nombres que usan los servicios .NET
 * (Seccion__Clave), así docker-compose.yml las comparte. Los valores por defecto son para correr
 * el servicio fuera de Docker.
 */
const env = (name: string, fallback: string): string => {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
};

const flag = (name: string, fallback: boolean): boolean => {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value.toLowerCase() === 'true';
};

export interface ServiceConfig {
  serviceName: string;
  port: number;
  database: { host: string; port: number; name: string; username: string; password: string };
  rabbit: { host: string; port: number; virtualHost: string; username: string; password: string };
  jwt: { authority: string; issuer: string; audience: string };
  seedDemoData: boolean;
  openApiEnabled: boolean;
  migrationsDir: string;
}

export function loadConfig(serviceName: string, defaults: { database: string; username: string }): ServiceConfig {
  return {
    serviceName,
    port: Number(env('PORT', '8080')),
    database: {
      host: env('Database__Host', 'localhost'),
      port: Number(env('Database__Port', '5432')),
      name: env('Database__Name', defaults.database),
      username: env('Database__Username', defaults.username),
      password: env('Database__Password', ''),
    },
    rabbit: {
      host: env('RabbitMq__Host', 'localhost'),
      port: Number(env('RabbitMq__Port', '5672')),
      virtualHost: env('RabbitMq__VirtualHost', '/'),
      username: env('RabbitMq__Username', 'guest'),
      password: env('RabbitMq__Password', 'guest'),
    },
    jwt: {
      authority: env('Jwt__Authority', 'http://localhost:5101'),
      issuer: env('Jwt__Issuer', 'motoflow-identity'),
      audience: env('Jwt__Audience', 'motoflow-api'),
    },
    seedDemoData: flag('Seed__DemoData', false),
    openApiEnabled: flag('OpenApi__Enabled', false),
    migrationsDir: env('MIGRATIONS_DIR', 'migrations'),
  };
}
