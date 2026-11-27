import 'server-only';
import { apiFetch } from '@/lib/api/client';
import type { LoginResponse } from './types';

export function login(email: string, password: string, clientAddress?: string) {
  return apiFetch<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    headers: clientAddress ? { 'X-Forwarded-For': clientAddress } : undefined,
    anonymous: true,
  });
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
  clientAddress?: string,
) {
  return apiFetch<LoginResponse['user']>('/api/v1/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
    headers: clientAddress ? { 'X-Forwarded-For': clientAddress } : undefined,
  });
}
