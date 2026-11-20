export type FieldError = { field: string; message: string };

export type ProblemDetails = {
  status: number;
  title: string;
  detail: string;
  code: string;
  errors?: FieldError[];
};

export class ApiError extends Error {
  constructor(readonly problem: ProblemDetails) {
    super(problem.detail);
    this.name = 'ApiError';
  }

  get status() {
    return this.problem.status;
  }

  get code() {
    return this.problem.code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function fieldErrorsOf(problem: ProblemDetails): Record<string, string> {
  return Object.fromEntries((problem.errors ?? []).map(({ field, message }) => [field, message]));
}

export async function toProblemDetails(response: Response): Promise<ProblemDetails> {
  try {
    return (await response.json()) as ProblemDetails;
  } catch {
    return {
      status: response.status,
      title: response.statusText,
      detail: 'El servidor respondió con un error inesperado',
      code: 'unknown_error',
    };
  }
}
