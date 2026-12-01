import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { DomainException } from '../../domain/shared/domain.js';
import { AppError, ValidationError } from '../../application/shared/application.js';
import { log } from '../../infrastructure/shared/context.js';

/** El cuerpo de la petición no se pudo leer (JSON roto o un tipo equivocado). */
export class MalformedRequestError extends Error {}

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'An error occurred while processing your request.',
};

const SECTIONS: Record<number, string> = { 400: '5.1', 401: '5.2', 403: '5.4', 404: '5.5', 409: '5.10', 422: '5.21' };

export const UNAUTHORIZED_DETAIL = 'Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión.';
export const FORBIDDEN_DETAIL = 'No tienes permiso para realizar esta acción.';

export function problem(status: number, code: string, detail: string, instance: string, extra: Record<string, unknown> = {}) {
  return {
    type: `https://tools.ietf.org/html/rfc9110#section-15.${SECTIONS[status] ?? '6.1'}`,
    title: TITLES[status] ?? 'Error',
    status,
    detail,
    instance,
    code,
    ...extra,
  };
}

/** Traduce excepciones a ProblemDetails con los mismos códigos que el resto de MotoFlow. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = this.toProblem(exception, request.originalUrl.split('?')[0] ?? request.url);
    response.status(body.status).type('application/problem+json').send(JSON.stringify(body));
  }

  private toProblem(exception: unknown, instance: string) {
    if (exception instanceof ValidationError) {
      return problem(400, exception.code, exception.message, instance, { errors: exception.errors });
    }
    if (exception instanceof AppError) {
      return problem(exception.status, exception.code, exception.message, instance);
    }
    if (exception instanceof DomainException) {
      return problem(422, exception.code, exception.message, instance);
    }
    if (exception instanceof MalformedRequestError || isBodyParserError(exception)) {
      return problem(400, 'malformed_json', 'El cuerpo de la petición no es válido.', instance);
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === 404) {
        return problem(404, 'not_found', 'El recurso no existe.', instance);
      }
      if (status === 401) {
        return problem(401, 'unauthorized', UNAUTHORIZED_DETAIL, instance);
      }
      if (status === 403) {
        return problem(403, 'forbidden', FORBIDDEN_DETAIL, instance);
      }
      if (status === 400) {
        return problem(400, 'malformed_json', 'El cuerpo de la petición no es válido.', instance);
      }
      return problem(status, 'error', exception.message, instance);
    }
    log.error('Unhandled exception', exception);
    return problem(500, 'unexpected_error', 'Ocurrió un error inesperado. Inténtalo de nuevo.', instance);
  }
}

function isBodyParserError(exception: unknown): boolean {
  const error = exception as { type?: string; status?: number } | null;
  return error?.type === 'entity.parse.failed' || (exception instanceof SyntaxError && error?.status === 400);
}
