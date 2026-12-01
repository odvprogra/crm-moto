import { SetMetadata, createParamDecorator, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { EMPTY_ID } from '../../domain/shared/domain.js';
import { ForbiddenError, UnauthorizedError, type CurrentUser } from '../../application/shared/application.js';
import type { ServiceConfig } from '../../infrastructure/shared/config.js';
import { FORBIDDEN_DETAIL, UNAUTHORIZED_DETAIL } from './problem-details.js';

const PUBLIC = 'motoflow:public';
const ROLES = 'motoflow:roles';

/** La ruta no pide token (salud, documentación). */
export const Public = () => SetMetadata(PUBLIC, true);

/** Solo estos roles pueden usar la ruta (o el controlador). */
export const RequireRoles = (...roles: string[]) => SetMetadata(ROLES, roles);

type AuthenticatedRequest = Request & { user?: CurrentUser };

/** Usuario del JWT ya validado. */
export const User = createParamDecorator((_: unknown, context: ExecutionContext): CurrentUser => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().user!;
});

/**
 * Valida el JWT que firma Identity (RS256) contra su JWKS, igual que los servicios .NET: emisor
 * "motoflow-identity", audiencia "motoflow-api" y un minuto de tolerancia. Toda ruta pide sesión,
 * salvo las marcadas con @Public().
 */
export class JwtAuthGuard implements CanActivate {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    private readonly reflector: Reflector,
    private readonly config: ServiceConfig,
  ) {
    this.jwks = createRemoteJWKSet(new URL(`${config.jwt.authority.replace(/\/+$/, '')}/.well-known/jwks.json`));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    if (!token) {
      throw new UnauthorizedError('unauthorized', UNAUTHORIZED_DETAIL);
    }

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.jwt.issuer,
        audience: this.config.jwt.audience,
        clockTolerance: 60,
      }));
    } catch {
      throw new UnauthorizedError('unauthorized', UNAUTHORIZED_DETAIL);
    }

    const user = toCurrentUser(payload);
    request.user = user;

    const required = this.reflector.getAllAndOverride<string[] | undefined>(ROLES, targets);
    if (required && !required.some((role) => user.roles.includes(role))) {
      throw new ForbiddenError('forbidden', FORBIDDEN_DETAIL);
    }
    return true;
  }
}

/** El claim "role" puede venir como texto (un rol) o como lista (varios). */
export function toCurrentUser(payload: JWTPayload): CurrentUser {
  const claim = payload.role;
  const roles = Array.isArray(claim) ? claim.map(String) : typeof claim === 'string' ? [claim] : [];
  const sub = typeof payload.sub === 'string' && /^[0-9a-f-]{36}$/i.test(payload.sub) ? payload.sub : EMPTY_ID;
  const name = typeof payload.name === 'string' ? payload.name : 'Sistema';
  return { userId: sub, name, roles };
}
