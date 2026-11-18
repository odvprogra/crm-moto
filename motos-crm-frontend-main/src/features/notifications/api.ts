import 'server-only';
import { cache } from 'react';
import { apiFetch, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { Notification } from './types';

export function listMyNotifications({ page, unreadOnly }: { page: number; unreadOnly: boolean }) {
  return apiFetch<Page<Notification>>(
    `/api/v1/notifications${query({ page, size: 20, unreadOnly })}`,
  );
}

export const countUnreadNotifications = cache(async () => {
  const page = await apiFetch<Page<Notification>>(
    `/api/v1/notifications${query({ page: 0, size: 1, unreadOnly: true })}`,
  );
  return page.totalItems;
});

export function listSentEmails({ page }: { page: number }) {
  return apiFetch<Page<Notification>>(
    `/api/v1/notifications/sent${query({ page, size: 20, channel: 'email' })}`,
  );
}

export function markNotificationRead(id: string) {
  return apiFetch<void>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}
