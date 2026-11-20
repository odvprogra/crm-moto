import { describe, expect, it } from 'vitest';
import { fieldErrorsOf, toProblemDetails } from './problem-details';

describe('fieldErrorsOf', () => {
  it('maps each field error by field name', () => {
    const errors = fieldErrorsOf({
      status: 400,
      title: 'Bad Request',
      detail: 'Datos inválidos',
      code: 'validation_failed',
      errors: [{ field: 'phone', message: 'Teléfono inválido' }],
    });

    expect(errors).toEqual({ phone: 'Teléfono inválido' });
  });
});

describe('toProblemDetails', () => {
  it('falls back to a generic problem when the body is not JSON', async () => {
    const response = new Response('<html>', { status: 502, statusText: 'Bad Gateway' });

    const problem = await toProblemDetails(response);

    expect(problem).toMatchObject({ status: 502, code: 'unknown_error' });
  });
});
