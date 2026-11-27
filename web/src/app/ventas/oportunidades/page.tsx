import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Section } from '@/components/ui/section';
import { SectionNav } from '@/components/ui/section-nav';
import {
  getPipeline,
  listClosedOpportunities,
  listOpenOpportunities,
  listSellers,
} from '@/features/sales/api';
import {
  ClosedOpportunityTable,
  PipelineBoard,
  SellerFilters,
} from '@/features/sales/components/opportunity-views';
import { SalesNav } from '@/features/sales/components/sales-tables';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';

export const metadata: Metadata = { title: 'Oportunidades' };

const BASE = '/ventas/oportunidades';

export default async function OpportunitiesPage({
  searchParams,
}: PageProps<'/ventas/oportunidades'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const sellerId = single(params.vendedor) || undefined;
  const closedStage = single(params.etapa);
  const stage = closedStage === 'won' || closedStage === 'lost' ? closedStage : undefined;
  const filters = { search, vendedor: sellerId };

  const [sellers, board] = await Promise.all([
    listSellers(),
    stage
      ? listClosedOpportunities({ page: pageNumber(params.page), stage, sellerId, search })
      : Promise.all([listOpenOpportunities({ sellerId, search }), getPipeline(sellerId)]),
  ]);

  return (
    <>
      <PageHeader
        title="Oportunidades"
        description="El proceso antes de la venta: del primer contacto a la negociación."
        actions={<ButtonLink href={`${BASE}/nueva`}>Nueva oportunidad</ButtonLink>}
      />
      <SalesNav />
      <SellerFilters
        action={BASE}
        sellers={sellers}
        currentUserId={session.userId}
        sellerId={sellerId}
        search={search}
        searchPlaceholder="Buscar por número, cliente o moto de interés"
      />
      <SectionNav
        label="Estado de las oportunidades"
        items={[
          { href: pageHref(BASE, 0, filters), label: 'Abiertas', active: !stage },
          {
            href: pageHref(BASE, 0, { ...filters, etapa: 'won' }),
            label: 'Ganadas',
            active: stage === 'won',
          },
          {
            href: pageHref(BASE, 0, { ...filters, etapa: 'lost' }),
            label: 'Perdidas',
            active: stage === 'lost',
          },
        ]}
      />
      {Array.isArray(board) ? (
        <PipelineBoard
          opportunities={board[0].items}
          pipeline={board[1]}
          filtered={Boolean(search || sellerId)}
        />
      ) : (
        <Section title={stage === 'won' ? 'Ganadas' : 'Perdidas'}>
          <ClosedOpportunityTable
            opportunities={board.items}
            emptyTitle={
              stage === 'won' ? 'Sin oportunidades ganadas' : 'Sin oportunidades perdidas'
            }
          />
          <Pagination
            page={board.page}
            totalPages={board.totalPages}
            hrefFor={(page) => pageHref(BASE, page, { ...filters, etapa: stage })}
          />
        </Section>
      )}
    </>
  );
}
