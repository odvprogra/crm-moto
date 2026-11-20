import 'server-only';
import { apiFetch, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { User } from './types';

export function listUsers({ page, search }: { page: number; search?: string }) {
  return apiFetch<Page<User>>(`/api/v1/users${query({ page, size: 50, search })}`);
}

export function createUser(input: {
  fullName: string;
  email: string;
  password: string;
  roles: string[];
}) {
  return apiFetch<User>('/api/v1/users', { method: 'POST', body: JSON.stringify(input) });
}

export function changeRoles(id: string, roles: string[]) {
  return apiFetch<User>(`/api/v1/users/${encodeURIComponent(id)}/roles`, {
    method: 'PUT',
    body: JSON.stringify({ roles }),
  });
}

export function resetPassword(id: string, newPassword: string) {
  return apiFetch<User>(`/api/v1/users/${encodeURIComponent(id)}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ newPassword }),
  });
}

export function deactivateUser(id: string) {
  return apiFetch<User>(`/api/v1/users/${encodeURIComponent(id)}/deactivate`, { method: 'POST' });
}
