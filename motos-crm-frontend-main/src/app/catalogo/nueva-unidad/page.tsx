import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createUnitAction } from '@/features/catalog/actions';
import { listModels } from '@/features/catalog/api';
import { UnitForm } from '@/features/catalog/components/catalog-forms';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nueva unidad' };

export default async function NewUnitPage() {
  await requireSession(PERMISSIONS.catalogAdmin);
  const models = await listModels();

  return (
    <>
      <PageHeader title="Nueva unidad" description="La unidad queda disponible para cotizar." />
      <UnitForm action={createUnitAction} models={models} />
    </>
  );
}
