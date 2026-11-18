import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createPartAction } from '@/features/parts/actions';
import { PartForm } from '@/features/parts/components/part-forms';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nuevo repuesto' };

export default async function NewPartPage() {
  await requireSession(PERMISSIONS.partsAdmin);

  return (
    <>
      <PageHeader
        title="Nuevo repuesto"
        description="El stock inicial queda registrado como un movimiento de entrada."
      />
      <PartForm action={createPartAction} />
    </>
  );
}
