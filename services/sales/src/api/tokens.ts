import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Actor } from '../application/ports.js';
import type { CurrentUser } from '../application/shared/application.js';

/** Tokens de inyección: los casos de uso no llevan decoradores de Nest, se registran por valor. */
export const TOKENS = {
  config: 'motoflow:config',
  dataSource: 'motoflow:data-source',
  sales: 'sales:app',
} as const;

/** Usuario del JWT más su token, para que Sales pueda consultar a Motorcycle en su nombre. */
export const ActorParam = createParamDecorator((_: unknown, context: ExecutionContext): Actor => {
  const request = context.switchToHttp().getRequest<Request & { user?: CurrentUser }>();
  return { ...request.user!, authorization: request.headers.authorization ?? null };
});
