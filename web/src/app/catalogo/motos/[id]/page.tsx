import { notFound } from 'next/navigation';
import { ButtonAnchor, ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getUnitDatasheet } from '@/features/catalog/api';
import { DatasheetView } from '@/features/catalog/components/datasheet-view';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function UnitDatasheetPage({ params }: PageProps<'/catalogo/motos/[id]'>) {
  await requireSession(PERMISSIONS.catalog);
  const { id } = await params;
  const datasheet = await getUnitDatasheet(id);

  if (!datasheet) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-5">
      <title>{`Ficha técnica ${datasheet.title} · MotoFlow`}</title>
      <PageHeader
        title={`Ficha técnica · ${datasheet.title}`}
        description={datasheet.vin ? `VIN ${datasheet.vin}` : undefined}
        actions={
          <>
            <ButtonAnchor href={`/catalogo/motos/${id}/ficha`}>Descargar PDF</ButtonAnchor>
            <ButtonLink href="/catalogo" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <DatasheetView datasheet={datasheet} />
    </div>
  );
}
