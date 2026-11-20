import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { listUsers } from '@/features/users/api';
import { UserList } from '@/features/users/components/user-views';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Usuarios' };

export default async function UsersPage() {
  const session = await requireSession(PERMISSIONS.users);
  const users = await listUsers({ page: 0 });

  return (
    <>
      <PageHeader
        title="Usuarios"
        description="Personal de la concesionaria y sus roles. Un usuario con rol Técnico aparece en el taller."
        actions={<ButtonLink href="/administracion/nuevo">Nuevo usuario</ButtonLink>}
      />
      <UserList users={users.items} currentUserId={session.userId} />
    </>
  );
}
