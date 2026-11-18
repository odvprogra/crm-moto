import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createUserAction } from '@/features/users/actions';
import { UserForm } from '@/features/users/components/user-form';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nuevo usuario' };

export default async function NewUserPage() {
  await requireSession(PERMISSIONS.users);

  return (
    <>
      <PageHeader
        title="Nuevo usuario"
        description="La contraseña debe tener al menos 8 caracteres."
      />
      <UserForm action={createUserAction} />
    </>
  );
}
