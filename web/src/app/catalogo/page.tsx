import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { ListFilters, pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listModels, listUnits } from '@/features/catalog/api';
import { ModelGrid, UnitTable } from '@/features/catalog/components/catalog-views';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';
import { UNIT_STATUS_OPTIONS } from '@/lib/labels';

export const metadata: Metadata = { title: 'Catálogo' };

export default async function CatalogPage({ searchParams }: PageProps<'/catalogo'>) {
  const session = await requireSession(PERMISSIONS.catalog);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const status = single(params.status) || undefined;
  const [models, units] = await Promise.all([
    listModels(),
    listUnits({ page: pageNumber(params.page), status, search }),
  ]);
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.catalogAdmin);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Catálogo"
        description="Marcas, modelos, versiones y unidades con su VIN."
        actions={
          isAdmin && (
            <>
              <ButtonLink href="/catalogo/nueva-unidad">Nueva unidad</ButtonLink>
              <ButtonLink href="/catalogo/nuevo-modelo" variant="secondary">
                Nuevo modelo
              </ButtonLink>
            </>
          )
        }
      />
      <ModelGrid models={models} />
      <div>
        <ListFilters
          action="/catalogo"
          label="Filtrar unidades"
          search={search}
          searchPlaceholder="Buscar por VIN, marca, modelo o propietario"
          status={status}
          statusOptions={UNIT_STATUS_OPTIONS}
        />
        <UnitTable units={units.items} filtered={Boolean(search || status)} />
        <Pagination
          page={units.page}
          totalPages={units.totalPages}
          hrefFor={(page) => pageHref('/catalogo', page, { search, status })}
        />
      </div>
    </div>
  );
}
