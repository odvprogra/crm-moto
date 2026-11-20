import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { DetailsList, Section } from '@/components/ui/section';
import { changePasswordAction } from '@/features/auth/actions';
import { PasswordForm } from '@/features/auth/components/password-form';
import { ROLE_LABELS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Mi cuenta' };

export default async function AccountPage() {
  const session = await requireSession();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Mi cuenta" description="Tus datos de acceso a MotoFlow." />
      <Section
        title="Datos"
        description="Si algo está mal, pídele al administrador que lo corrija."
      >
        <DetailsList
          items={[
            { label: 'Nombre', value: session.name },
            { label: 'Correo electrónico', value: session.email },
            { label: 'Roles', value: session.roles.map((role) => ROLE_LABELS[role]).join(', ') },
          ]}
        />
      </Section>
      <Section
        title="Cambiar contraseña"
        description="Escribe tu contraseña actual y la nueva. Tu sesión sigue abierta."
      >
        <PasswordForm action={changePasswordAction} />
      </Section>
    </div>
  );
}
