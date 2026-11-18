import type { Metadata } from 'next';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { CONTROL } from '@/components/ui/control';
import { PageHeader } from '@/components/ui/page-header';
import { listMaintenanceRecords } from '@/features/service-orders/api';
import { MaintenanceHistory } from '@/features/service-orders/components/maintenance-history';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Historial de mantenimiento' };

export default async function MaintenanceHistoryPage({
  searchParams,
}: PageProps<'/taller/historial'>) {
  await requireSession();
  const params = await searchParams;
  const identifier = single(params.identificador)?.trim() || undefined;
  const records = identifier ? await listMaintenanceRecords(identifier) : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Historial de mantenimiento"
        description="Todos los servicios entregados de una moto."
      />
      <Form action="/taller/historial" role="search" className="flex max-w-2xl gap-2">
        <label htmlFor="history-search" className="sr-only">
          VIN o número de serie
        </label>
        <input
          id="history-search"
          name="identificador"
          type="search"
          required
          defaultValue={identifier}
          placeholder="VIN o número de serie"
          className={`${CONTROL} flex-1 font-mono uppercase`}
        />
        <Button type="submit" variant="secondary">
          Ver historial
        </Button>
      </Form>
      {records && identifier && (
        <MaintenanceHistory records={records.items} identifier={identifier} />
      )}
    </div>
  );
}
