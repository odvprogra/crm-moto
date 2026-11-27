import 'server-only';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { ApiError, toProblemDetails } from './problem-details';

const API_URL = process.env.API_URL ?? 'http://localhost:8080';

type ApiFetchInit = RequestInit & { anonymous?: boolean };

export async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<T> {
  const { anonymous = false, ...request } = init;
  const session = anonymous ? null : await getSession();

  if (!anonymous && !session) {
    redirect('/login');
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...request,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
      ...request.headers,
    },
  });

  if (response.status === 401 && !anonymous) {
    redirect('/login?sesion=expirada');
  }

  if (!response.ok) {
    throw new ApiError(await toProblemDetails(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiFetchOrNull<T>(path: string): Promise<T | null> {
  try {
    return await apiFetch<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function query(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export async function apiFetchFile(path: string): Promise<Response> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });

  if (response.status === 401) {
    redirect('/login?sesion=expirada');
  }
  if (!response.ok) {
    throw new ApiError(await toProblemDetails(response));
  }
  return response;
}
