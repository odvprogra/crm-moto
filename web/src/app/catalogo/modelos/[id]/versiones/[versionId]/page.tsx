import { notFound } from 'next/navigation';
import { ButtonAnchor, ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { updateSpecsAction } from '@/features/catalog/actions';
import { getVersionDatasheet } from '@/features/catalog/api';
import { DatasheetView, SpecsForm } from '@/features/catalog/components/datasheet-view';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function VersionDatasheetPage({
  params,
}: PageProps<'/catalogo/modelos/[id]/versiones/[versionId]'>) {
  const session = await requireSession(PERMISSIONS.catalog);
  const { id, versionId } = await params;
  const datasheet = await getVersionDatasheet(id, versionId);

  if (!datasheet) {
    notFound();
  }

  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.catalogAdmin);
  const pdfHref = `/catalogo/modelos/${id}/versiones/${versionId}/ficha`;

  return (
    <div className="flex flex-col gap-5">
      <title>{`Ficha técnica ${datasheet.title} · MotoFlow`}</title>
      <PageHeader
        title={`Ficha técnica · ${datasheet.title}`}
        description="Especificaciones de la versión. Cada unidad suma su VIN, color y año."
        actions={
          <>
            <ButtonAnchor href={pdfHref}>Descargar PDF</ButtonAnchor>
            <ButtonLink href="/catalogo" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <DatasheetView datasheet={datasheet} />
      {isAdmin && (
        <Section
          title="Editar ficha técnica"
          description="Los campos vacíos se muestran como no informados en la ficha y en el PDF."
        >
          <SpecsForm specs={datasheet.specs} action={updateSpecsAction.bind(null, id, versionId)} />
        </Section>
      )}
    </div>
  );
}
