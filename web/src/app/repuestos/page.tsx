import type { Metadata } from 'next';
import Form from 'next/form';
import { Button, ButtonLink } from '@/components/ui/button';
import { CHOICE, CONTROL } from '@/components/ui/control';
import { pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listParts } from '@/features/parts/api';
import { PartTable } from '@/features/parts/components/part-table';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';

export const metadata: Metadata = { title: 'Repuestos' };

export default async function PartsPage({ searchParams }: PageProps<'/repuestos'>) {
  const session = await requireSession(PERMISSIONS.parts);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const lowStock = single(params.bajo) === '1';
  const parts = await listParts({ page: pageNumber(params.page), search, lowStock });

  return (
    <>
      <PageHeader
        title="Repuestos"
        description="Disponible = stock − reservado por las órdenes del taller."
        actions={
          hasAnyRole(session.roles, PERMISSIONS.partsAdmin) && (
            <ButtonLink href="/repuestos/nuevo">Nuevo repuesto</ButtonLink>
          )
        }
      />
      <Form
        action="/repuestos"
        role="search"
        className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor="part-search" className="sr-only">
          Buscar repuestos
        </label>
        <input
          id="part-search"
          name="search"
          type="search"
          defaultValue={search}
          placeholder="Buscar por código o nombre"
          className={`${CONTROL} flex-1`}
        />
        <label className={CHOICE}>
          <input
            type="checkbox"
            name="bajo"
            value="1"
            defaultChecked={lowStock}
            className="size-4"
          />
          Solo stock bajo
        </label>
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>
        {(search || lowStock) && (
          <ButtonLink href="/repuestos" variant="secondary">
            Limpiar
          </ButtonLink>
        )}
      </Form>
      <PartTable parts={parts.items} filtered={Boolean(search || lowStock)} />
      <Pagination
        page={parts.page}
        totalPages={parts.totalPages}
        hrefFor={(page) =>
          pageHref('/repuestos', page, { search, bajo: lowStock ? '1' : undefined })
        }
      />
    </>
  );
}
