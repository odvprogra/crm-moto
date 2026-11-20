import { ActionForm } from '@/components/ui/action-form';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDateTime } from '@/lib/format';
import type { FormAction } from '@/lib/action-state';
import type { StatusInfo } from '@/lib/labels';
import type { Notification } from '../types';

type NotificationListProps = {
  notifications: Notification[];
  markRead?: (id: string) => FormAction;
  emptyTitle: string;
  emptyDescription: string;
};

const EMAIL_STATUS: Record<string, StatusInfo> = {
  sent: { label: 'Enviado', tone: 'done' },
  pending: { label: 'Pendiente', tone: 'pending' },
  failed: { label: 'Falló', tone: 'attention' },
  skipped: { label: 'Omitido', tone: 'cancelled' },
};

export function NotificationList({
  notifications,
  markRead,
  emptyTitle,
  emptyDescription,
}: NotificationListProps) {
  if (notifications.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <ul>
      {notifications.map((notification) => {
        const unread = notification.channel === 'in_app' && !notification.readAt;
        const status = EMAIL_STATUS[notification.status];
        return (
          <li
            key={notification.id}
            className={`border-b border-l-2 border-b-line px-3 py-2.5 ${
              unread ? 'border-l-accent bg-accent-subtle' : 'border-l-transparent'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className={unread ? 'font-semibold' : 'font-medium'}>
                  {unread && <span className="sr-only">No leído: </span>}
                  {notification.subject}
                </p>
                <p className="text-caption text-muted">
                  {formatDateTime(notification.createdAt)}
                  {notification.recipientEmail &&
                    ` · Para ${notification.recipientName ?? ''} <${notification.recipientEmail}>`}
                </p>
              </div>
              {notification.channel === 'email' && status && <StatusBadge {...status} />}
            </div>
            <p className="mt-1.5">{notification.body}</p>
            {notification.lastError && (
              <p className="mt-1 text-caption text-muted">{notification.lastError}</p>
            )}
            {unread && markRead && (
              <ActionForm
                action={markRead(notification.id)}
                submitLabel="Marcar como leído"
                variant="secondary"
                className="mt-3"
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
