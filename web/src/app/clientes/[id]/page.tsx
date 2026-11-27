import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { TextField } from '@/components/ui/text-field';
import { convertProspectAction } from '@/features/customers/actions';
import { getCustomerHistory, listOwnedMotorcycles } from '@/features/customers/api';
import {
  CommercialHistory,
  CustomerDetails,
  OwnedMotorcycles,
} from '@/features/customers/components/customer-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function CustomerPage({ params }: PageProps<'/clientes/[id]'>) {
  const session = await requireSession(PERMISSIONS.customers);
  const { id } = await params;
  const [history, motorcycles] = await Promise.all([
    getCustomerHistory(id),
    listOwnedMotorcycles(id),
  ]);

  if (!history) {
    notFound();
  }

  const { customer } = history;
  const canSell = hasAnyRole(session.roles, PERMISSIONS.sales);

  return (
    <div className="flex flex-col gap-5">
      <title>{`${customer.fullName} · MotoFlow`}</title>
      <PageHeader
        title={customer.fullName}
        description={customer.type === 'prospect' ? 'Prospecto' : 'Cliente'}
        actions={
          <>
            {canSell && (
              <>
                <ButtonLink href={`/ventas/oportunidades/nueva?cliente=${customer.id}`}>
                  Nueva oportunidad
                </ButtonLink>
                <ButtonLink
                  href={`/ventas/cotizaciones/nueva?cliente=${customer.id}`}
                  variant="secondary"
                >
                  Cotizar moto
                </ButtonLink>
              </>
            )}
            <ButtonLink href={`/clientes/${customer.id}/editar`} variant="secondary">
              Editar
            </ButtonLink>
            <ButtonLink href="/clientes" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <CustomerDetails customer={customer} />
      {customer.type === 'prospect' && canSell && (
        <Section
          title="Convertir en cliente"
          description="Para confirmar una venta, el prospecto debe registrar su CI o NIT."
        >
          <ActionForm
            action={convertProspectAction.bind(null, customer.id)}
            submitLabel="Convertir en cliente"
            pendingLabel="Convirtiendo…"
            className="max-w-sm"
          >
            <TextField
              label="Documento (CI o NIT)"
              name="documentId"
              required
              minLength={5}
              maxLength={20}
            />
          </ActionForm>
        </Section>
      )}
      <OwnedMotorcycles motorcycles={motorcycles} />
      {canSell && <CommercialHistory history={history} />}
    </div>
  );
}
