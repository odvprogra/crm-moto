import type { Metadata } from 'next';
import { pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Section } from '@/components/ui/section';
import { markReadAction } from '@/features/notifications/actions';
import { listMyNotifications, listSentEmails } from '@/features/notifications/api';
import { NotificationList } from '@/features/notifications/components/notification-list';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'Avisos' };

export default async function NotificationsPage({ searchParams }: PageProps<'/notificaciones'>) {
  const session = await requireSession();
  const params = await searchParams;
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.users);
  const [inbox, emails] = await Promise.all([
    listMyNotifications({ page: pageNumber(params.page), unreadOnly: false }),
    isAdmin ? listSentEmails({ page: 0 }) : null,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Avisos"
        description="Avisos internos para tu rol: órdenes asignadas, repuestos sin stock y stock bajo."
      />
      <div>
        <NotificationList
          notifications={inbox.items}
          markRead={(id) => markReadAction.bind(null, id)}
          emptyTitle="No tienes avisos"
          emptyDescription="Te avisaremos aquí cuando pase algo que te corresponda."
        />
        <Pagination
          page={inbox.page}
          totalPages={inbox.totalPages}
          hrefFor={(page) => pageHref('/notificaciones', page, {})}
        />
      </div>
      {emails && (
        <Section
          title="Correos enviados a clientes"
          description="Simulados: se pueden ver en Mailpit."
        >
          <NotificationList
            notifications={emails.items}
            emptyTitle="Todavía no se enviaron correos"
            emptyDescription="Las cotizaciones, ventas y avances del taller generan correos al cliente."
          />
        </Section>
      )}
    </div>
  );
}
