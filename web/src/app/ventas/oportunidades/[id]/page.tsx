import { notFound } from 'next/navigation';
import { Notice } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import {
  logActivityAction,
  loseOpportunityAction,
  moveOpportunityAction,
  reassignOpportunityAction,
} from '@/features/sales/actions';
import { getOpportunity, listSellers } from '@/features/sales/api';
import {
  ActivityTimeline,
  OpportunityActions,
  OpportunityDetails,
  OpportunityQuotations,
  StageProgress,
} from '@/features/sales/components/opportunity-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function OpportunityPage({ params }: PageProps<'/ventas/oportunidades/[id]'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const { id } = await params;
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.salesAdmin);
  const [opportunity, sellers] = await Promise.all([
    getOpportunity(id),
    isAdmin ? listSellers() : Promise.resolve(undefined),
  ]);

  if (!opportunity) {
    notFound();
  }

  const open = opportunity.stage !== 'won' && opportunity.stage !== 'lost';
  const canManage = isAdmin || opportunity.seller.id === session.userId;

  return (
    <div className="flex flex-col gap-5">
      <title>{`Oportunidad ${opportunity.number} · MotoFlow`}</title>
      <PageHeader
        title={`Oportunidad ${opportunity.number}`}
        description={`${opportunity.customerName} · ${opportunity.interest}`}
        actions={
          <>
            {open && canManage && (
              <ButtonLink href={`/ventas/cotizaciones/nueva?oportunidad=${opportunity.id}`}>
                Cotizar
              </ButtonLink>
            )}
            <ButtonLink href="/ventas/oportunidades" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <StageProgress stage={opportunity.stage} />
      {open && !canManage && (
        <Notice>
          Esta oportunidad pertenece a {opportunity.seller.name}. Solo el vendedor asignado o un
          administrador pueden modificarla.
        </Notice>
      )}
      <OpportunityDetails opportunity={opportunity} />
      {open && canManage && (
        <OpportunityActions
          opportunity={opportunity}
          sellers={sellers}
          logActivity={logActivityAction.bind(null, opportunity.id)}
          move={moveOpportunityAction.bind(null, opportunity.id)}
          lose={loseOpportunityAction.bind(null, opportunity.id)}
          reassign={isAdmin ? reassignOpportunityAction.bind(null, opportunity.id) : undefined}
        />
      )}
      <OpportunityQuotations opportunity={opportunity} />
      <ActivityTimeline opportunity={opportunity} />
    </div>
  );
}
