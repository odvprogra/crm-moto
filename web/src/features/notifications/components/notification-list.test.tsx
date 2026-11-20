import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Notification } from '../types';
import { NotificationList } from './notification-list';

const notice: Notification = {
  id: 'n1',
  channel: 'in_app',
  recipientName: null,
  recipientEmail: null,
  targetRole: 'WorkshopManager',
  subject: 'Repuesto sin stock: Kit de arrastre',
  body: 'Una orden espera 6 unidades.',
  eventType: 'PartReservationPending',
  status: 'sent',
  lastError: null,
  createdAt: '2026-11-07T12:00:00Z',
  sentAt: '2026-11-07T12:00:00Z',
  readAt: null,
};

describe('NotificationList', () => {
  it('offers to mark an unread notice as read', () => {
    render(
      <NotificationList
        notifications={[notice]}
        markRead={() => vi.fn(async () => ({}))}
        emptyTitle="Sin avisos"
        emptyDescription="Nada por ahora"
      />,
    );

    expect(screen.getByText('Repuesto sin stock: Kit de arrastre')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar como leído' })).toBeInTheDocument();
  });

  it('hides the action once the notice was read', () => {
    render(
      <NotificationList
        notifications={[{ ...notice, readAt: '2026-11-07T13:00:00Z' }]}
        markRead={() => vi.fn(async () => ({}))}
        emptyTitle="Sin avisos"
        emptyDescription="Nada por ahora"
      />,
    );

    expect(screen.queryByRole('button', { name: 'Marcar como leído' })).not.toBeInTheDocument();
  });

  it('shows the empty state', () => {
    render(
      <NotificationList
        notifications={[]}
        emptyTitle="Sin avisos"
        emptyDescription="Nada por ahora"
      />,
    );

    expect(screen.getByText('Sin avisos')).toBeInTheDocument();
  });
});
