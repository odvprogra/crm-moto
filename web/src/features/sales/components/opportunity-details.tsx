import Link from 'next/link';
import { ActionForm } from '@/components/ui/action-form';
import { EmptyState } from '@/components/ui/empty-state';
import { DetailsList, Section } from '@/components/ui/section';
import { SelectField } from '@/components/ui/select-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import type { FormAction } from '@/lib/action-state';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import {
  ACTIVITY_TYPES,
  LEAD_SOURCES,
  MANUAL_OPPORTUNITY_STAGES,
  OPEN_OPPORTUNITY_STAGES,
  PAYMENT_PREFERENCES,
  labelOptions,
  opportunityStage,
  quotationStatus,
} from '@/lib/labels';
import type { Opportunity, SellerOption } from '../types';

export function OpportunityDetails({ opportunity }: { opportunity: Opportunity }) {
  return (
    <Section title="Oportunidad">
      <DetailsList
        items={[
          { label: 'Etapa', value: <StatusBadge {...opportunityStage(opportunity.stage)} /> },
          {
            label: 'Cliente',
            value: (
              <Link
                href={`/clientes/${opportunity.customerId}`}
                className="text-accent hover:underline"
              >
                {opportunity.customerName}
              </Link>
            ),
          },
          { label: 'Vendedor', value: opportunity.seller.name },
          { label: 'Moto de interés', value: opportunity.interest },
          { label: 'Canal', value: LEAD_SOURCES[opportunity.source] ?? opportunity.source },
          {
            label: 'Presupuesto',
            value: opportunity.budget === null ? '—' : formatMoney(opportunity.budget),
          },
          {
            label: 'Forma de pago',
            value: PAYMENT_PREFERENCES[opportunity.paymentPreference] ?? '—',
          },
          { label: 'Abierta', value: formatDate(opportunity.createdAt) },
          ...(opportunity.closedAt
            ? [{ label: 'Cerrada', value: formatDate(opportunity.closedAt) }]
            : []),
          ...(opportunity.lostReason
            ? [{ label: 'Motivo de pérdida', value: opportunity.lostReason }]
            : []),
          ...(opportunity.saleId
            ? [
                {
                  label: 'Venta',
                  value: (
                    <Link
                      href={`/ventas/${opportunity.saleId}`}
                      className="text-accent hover:underline"
                    >
                      Ver venta
                    </Link>
                  ),
                },
              ]
            : []),
        ]}
      />
    </Section>
  );
}

export function StageProgress({ stage }: { stage: string }) {
  const current = OPEN_OPPORTUNITY_STAGES.indexOf(
    stage as (typeof OPEN_OPPORTUNITY_STAGES)[number],
  );
  const closed = current === -1;

  return (
    <ol aria-label="Etapas de la oportunidad" className="flex flex-wrap gap-1.5">
      {OPEN_OPPORTUNITY_STAGES.map((item, index) => {
        const reached = closed ? stage === 'won' : index <= current;
        return (
          <li
            key={item}
            aria-current={index === current ? 'step' : undefined}
            className={`rounded-sm border px-2 py-1 text-caption ${
              reached
                ? 'border-accent bg-accent-subtle font-semibold text-accent'
                : 'border-line text-muted'
            }`}
          >
            {opportunityStage(item).label}
          </li>
        );
      })}
      {closed && (
        <li>
          <StatusBadge {...opportunityStage(stage)} />
        </li>
      )}
    </ol>
  );
}

export function ActivityTimeline({ opportunity }: { opportunity: Opportunity }) {
  return (
    <Section title="Actividades" description="Llamadas, visitas, pruebas de manejo y notas.">
      {opportunity.activities.length === 0 ? (
        <EmptyState
          title="Sin actividades"
          description="Registra el primer contacto con el cliente para mover la oportunidad."
        />
      ) : (
        <ol className="divide-y divide-line">
          {opportunity.activities.map((activity) => (
            <li key={activity.id} className="py-3">
              <p className="font-medium">
                {ACTIVITY_TYPES[activity.type] ?? activity.type}
                <span className="font-normal text-muted">
                  {' '}
                  · {formatDateTime(activity.occurredAt)} · {activity.author.name}
                </span>
              </p>
              <p className="mt-0.5 whitespace-pre-line">{activity.notes}</p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

export function OpportunityQuotations({ opportunity }: { opportunity: Opportunity }) {
  return (
    <Section title="Cotizaciones de esta oportunidad">
      {opportunity.quotations.length === 0 ? (
        <EmptyState
          title="Todavía no se cotizó"
          description="Al crear la primera cotización la oportunidad pasa a Cotizada."
        />
      ) : (
        <ul className="divide-y divide-line">
          {opportunity.quotations.map((quotation) => (
            <li
              key={quotation.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div>
                <Link
                  href={`/ventas/cotizaciones/${quotation.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  Cotización {quotation.number}
                </Link>
                <p className="text-muted">
                  {quotation.motorcycleDescription} · {formatMoney(quotation.total)} ·{' '}
                  {formatDate(quotation.createdAt)}
                </p>
              </div>
              <StatusBadge {...quotationStatus(quotation.status)} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

type OpportunityActionsProps = {
  opportunity: Opportunity;
  sellers?: SellerOption[];
  logActivity: FormAction;
  move: FormAction;
  lose: FormAction;
  reassign?: FormAction;
};

export function OpportunityActions({
  opportunity,
  sellers,
  logActivity,
  move,
  lose,
  reassign,
}: OpportunityActionsProps) {
  const stages = MANUAL_OPPORTUNITY_STAGES.filter((stage) =>
    opportunity.quotedAt ? stage === 'negotiation' : stage !== 'negotiation',
  ).filter((stage) => stage !== opportunity.stage);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Section
        title="Registrar actividad"
        description="Un contacto mueve una oportunidad nueva a Contactada; una prueba de manejo, a Prueba de manejo."
      >
        <ActionForm
          action={logActivity}
          submitLabel="Registrar"
          pendingLabel="Registrando…"
          successMessage="Actividad registrada."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Tipo de actividad"
              name="type"
              required
              defaultValue="call"
              options={labelOptions(ACTIVITY_TYPES)}
            />
            <TextField
              label="Fecha y hora"
              name="occurredAt"
              type="datetime-local"
              hint="Vacío: ahora"
            />
          </div>
          <TextAreaField label="Detalle" name="notes" required maxLength={500} />
        </ActionForm>
      </Section>
      <div className="flex flex-col gap-5">
        {stages.length > 0 && (
          <Section title="Cambiar de etapa">
            <ActionForm
              action={move}
              submitLabel="Mover"
              pendingLabel="Moviendo…"
              variant="secondary"
            >
              <SelectField
                label="Nueva etapa"
                name="stage"
                required
                options={stages.map((stage) => ({
                  value: stage,
                  label: opportunityStage(stage).label,
                }))}
              />
            </ActionForm>
          </Section>
        )}
        {reassign && sellers && sellers.length > 0 && (
          <Section title="Reasignar vendedor">
            <ActionForm
              action={reassign}
              submitLabel="Reasignar"
              pendingLabel="Reasignando…"
              variant="secondary"
              successMessage="Vendedor reasignado. Se le dejó un aviso."
            >
              <SelectField
                label="Vendedor"
                name="sellerId"
                required
                defaultValue={opportunity.seller.id}
                options={sellers.map((seller) => ({ value: seller.id, label: seller.fullName }))}
              />
            </ActionForm>
          </Section>
        )}
        <Section title="Marcar como perdida">
          <ActionForm
            action={lose}
            submitLabel="Marcar como perdida"
            pendingLabel="Guardando…"
            variant="danger"
            confirmation={{
              title: `¿Marcar la oportunidad ${opportunity.number} como perdida?`,
              description: 'La oportunidad queda cerrada y ya no se podrá cotizar desde ella.',
            }}
          >
            <TextAreaField
              label="Motivo"
              name="reason"
              required
              maxLength={300}
              placeholder="Compró en otra concesionaria, no calificó para el crédito…"
            />
          </ActionForm>
        </Section>
      </div>
    </div>
  );
}
