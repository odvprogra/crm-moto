import Form from 'next/form';
import Link from 'next/link';
import { Button, ButtonLink } from '@/components/ui/button';
import { CONTROL } from '@/components/ui/control';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate, formatMoney } from '@/lib/format';
import { LEAD_SOURCES, OPEN_OPPORTUNITY_STAGES, opportunityStage } from '@/lib/labels';
import type { OpportunitySummary, PipelineStage, SellerOption } from '../types';

type PipelineBoardProps = {
  opportunities: OpportunitySummary[];
  pipeline: PipelineStage[];
  filtered?: boolean;
};

export function PipelineBoard({ opportunities, pipeline, filtered }: PipelineBoardProps) {
  if (opportunities.length === 0) {
    return (
      <EmptyState
        title={filtered ? 'Sin resultados' : 'No hay oportunidades abiertas'}
        description={
          filtered
            ? 'No hay oportunidades abiertas que coincidan con el filtro.'
            : 'Abre una oportunidad cuando un cliente o prospecto muestre interés en una moto.'
        }
        action={<ButtonLink href="/ventas/oportunidades/nueva">Nueva oportunidad</ButtonLink>}
      />
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
      {OPEN_OPPORTUNITY_STAGES.map((stage) => {
        const cards = opportunities.filter((opportunity) => opportunity.stage === stage);
        const totals = pipeline.find((item) => item.stage === stage);
        const label = opportunityStage(stage).label;
        return (
          <section
            key={stage}
            aria-label={`Etapa ${label}`}
            className="flex flex-col gap-2 rounded-sm border border-line bg-surface p-2"
          >
            <header className="px-1">
              <h2 className="text-label font-semibold">{label}</h2>
              <p className="text-caption text-muted">
                {totals?.count ?? cards.length} · {formatMoney(totals?.budget ?? 0)}
              </p>
            </header>
            <ul className="flex flex-col gap-2">
              {cards.map((opportunity) => (
                <li key={opportunity.id}>
                  <OpportunityCard opportunity={opportunity} />
                </li>
              ))}
              {cards.length === 0 && <li className="px-1 py-2 text-caption text-muted">Vacía</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function OpportunityCard({ opportunity }: { opportunity: OpportunitySummary }) {
  return (
    <Link
      href={`/ventas/oportunidades/${opportunity.id}`}
      className="block rounded-sm border border-line bg-canvas p-2 hover:border-accent focus-visible:border-accent"
    >
      <span className="block font-medium text-accent">{opportunity.customerName}</span>
      <span className="block text-caption">{opportunity.interest}</span>
      <span className="mt-1 block text-caption text-muted">
        {opportunity.seller.name}
        {opportunity.budget !== null && ` · ${formatMoney(opportunity.budget)}`}
      </span>
      <span className="block text-caption text-muted">
        {opportunity.lastActivityAt
          ? `Último contacto ${formatDate(opportunity.lastActivityAt)}`
          : `Sin contacto desde ${formatDate(opportunity.createdAt)}`}
      </span>
    </Link>
  );
}

export function ClosedOpportunityTable({
  opportunities,
  emptyTitle,
}: {
  opportunities: OpportunitySummary[];
  emptyTitle: string;
}) {
  if (opportunities.length === 0) {
    return (
      <EmptyState title={emptyTitle} description="Las oportunidades cerradas aparecerán aquí." />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Número
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Cliente
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Interés
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Canal
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Vendedor
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Cerrada
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Etapa
            </th>
          </tr>
        </thead>
        <tbody>
          {opportunities.map((opportunity) => (
            <tr key={opportunity.id} className="border-b border-line hover:bg-surface">
              <td className="px-3 py-2">
                <Link
                  href={`/ventas/oportunidades/${opportunity.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  {opportunity.number}
                </Link>
              </td>
              <td className="px-3 py-2">{opportunity.customerName}</td>
              <td className="px-3 py-2">{opportunity.interest}</td>
              <td className="px-3 py-2">
                {LEAD_SOURCES[opportunity.source] ?? opportunity.source}
              </td>
              <td className="px-3 py-2">{opportunity.seller.name}</td>
              <td className="px-3 py-2">
                {opportunity.closedAt ? formatDate(opportunity.closedAt) : '—'}
              </td>
              <td className="px-3 py-2">
                <StatusBadge {...opportunityStage(opportunity.stage)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type SellerFiltersProps = {
  action: string;
  sellers: SellerOption[];
  currentUserId: string;
  sellerId?: string;
  search?: string;
  searchPlaceholder: string;
};

export function SellerFilters({
  action,
  sellers,
  currentUserId,
  sellerId,
  search,
  searchPlaceholder,
}: SellerFiltersProps) {
  const others = sellers.filter((seller) => seller.id !== currentUserId);
  return (
    <Form
      action={action}
      className="mb-3 flex flex-col gap-2 sm:flex-row"
      role="search"
      aria-label="Filtrar por vendedor"
    >
      <label htmlFor={`${action}-search`} className="sr-only">
        Buscar
      </label>
      <input
        id={`${action}-search`}
        name="search"
        type="search"
        defaultValue={search}
        placeholder={searchPlaceholder}
        className={`${CONTROL} flex-1`}
      />
      <label htmlFor={`${action}-seller`} className="sr-only">
        Vendedor
      </label>
      <select
        id={`${action}-seller`}
        name="vendedor"
        defaultValue={sellerId ?? ''}
        className={CONTROL}
      >
        <option value="">Todos los vendedores</option>
        <option value={currentUserId}>Mis oportunidades</option>
        {others.map((seller) => (
          <option key={seller.id} value={seller.id}>
            {seller.fullName}
          </option>
        ))}
      </select>
      <Button type="submit" variant="secondary">
        Filtrar
      </Button>
      {(search || sellerId) && (
        <ButtonLink href={action} variant="secondary">
          Limpiar
        </ButtonLink>
      )}
    </Form>
  );
}
