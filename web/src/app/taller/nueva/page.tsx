import type { Metadata } from 'next';
import Form from 'next/form';
import { AutoRefresh } from '@/components/ui/auto-refresh';
import { Button, ButtonLink } from '@/components/ui/button';
import { CONTROL } from '@/components/ui/control';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { createServiceOrderAction } from '@/features/service-orders/actions';
import { searchWorkshopMotorcycles } from '@/features/service-orders/api';
import { NewOrderForm } from '@/features/service-orders/components/workshop-forms';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Nueva orden de servicio' };

export default async function NewOrderPage({ searchParams }: PageProps<'/taller/nueva'>) {
  await requireSession(PERMISSIONS.workshopFrontDesk);
  const params = await searchParams;
  const search = single(params.buscar)?.trim() || undefined;
  const justRegistered = single(params.registrada) === '1';
  const motorcycles = search ? await searchWorkshopMotorcycles(search) : [];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Nueva orden de servicio"
        description="Busca la moto por VIN, número de serie o nombre del propietario."
        actions={
          <ButtonLink href="/taller/moto-externa" variant="secondary">
            Registrar moto externa
          </ButtonLink>
        }
      />
      <Form action="/taller/nueva" role="search" className="flex max-w-2xl gap-2">
        <label htmlFor="motorcycle-search" className="sr-only">
          Buscar moto
        </label>
        <input
          id="motorcycle-search"
          name="buscar"
          type="search"
          required
          defaultValue={search}
          placeholder="VIN, número de serie o propietario"
          className={`${CONTROL} flex-1`}
        />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </Form>

      {search && motorcycles.length === 0 && (
        <EmptyState
          title={
            justRegistered ? 'La moto se está registrando en el taller' : 'No encontramos la moto'
          }
          description={
            justRegistered
              ? 'El taller recibe la moto por un evento; vuelve a buscar en unos segundos.'
              : 'El taller solo conoce motos entregadas por la concesionaria o motos externas registradas.'
          }
          action={
            <div className="flex flex-col items-center gap-2">
              <ButtonLink
                href={`/taller/nueva?buscar=${encodeURIComponent(search)}`}
                variant="secondary"
              >
                Buscar de nuevo
              </ButtonLink>
              {justRegistered && <AutoRefresh />}
            </div>
          }
        />
      )}

      {motorcycles.length > 0 && (
        <NewOrderForm action={createServiceOrderAction} motorcycles={motorcycles} />
      )}
    </div>
  );
}
