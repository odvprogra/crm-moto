import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createModelAction } from '@/features/catalog/actions';
import { listBrands } from '@/features/catalog/api';
import { ModelForm } from '@/features/catalog/components/catalog-forms';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nuevo modelo' };

export default async function NewModelPage() {
  await requireSession(PERMISSIONS.catalogAdmin);
  const brands = await listBrands();

  return (
    <>
      <PageHeader title="Nuevo modelo" description="Registra el modelo con su primera versión." />
      <ModelForm action={createModelAction} brands={brands} />
    </>
  );
}
