import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { DetailsList, Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate, formatMoney } from '@/lib/format';
import {
  customerType,
  opportunityStage,
  quotationStatus,
  reservationStatus,
  saleStatus,
  unitStatus,
} from '@/lib/labels';
import type { Customer, CustomerHistory, OwnedMotorcycle } from '../types';

export function CustomerDetails({ customer }: { customer: Customer }) {
  return (
    <Section title="Datos de contacto">
      <DetailsList
        items={[
          { label: 'Tipo', value: <StatusBadge {...customerType(customer.type)} /> },
          { label: 'Documento', value: customer.documentId ?? 'Sin documento' },
          { label: 'Teléfono', value: customer.phone },
          { label: 'Correo', value: customer.email ?? 'Sin correo' },
          { label: 'Interés', value: customer.interest ?? 'Sin registrar' },
          { label: 'Registrado', value: formatDate(customer.createdAt) },
        ]}
      />
    </Section>
  );
}

export function OwnedMotorcycles({ motorcycles }: { motorcycles: OwnedMotorcycle[] }) {
  return (
    <Section title="Motos del cliente">
      {motorcycles.length === 0 ? (
        <EmptyState
          title="Sin motos registradas"
          description="Aparecen aquí cuando se le entrega una moto o se registra una moto externa a su nombre."
        />
      ) : (
        <ul className="divide-y divide-line">
          {motorcycles.map((motorcycle) => (
            <li
              key={motorcycle.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div>
                <p className="font-medium">{motorcycle.description}</p>
                <p className="text-muted">
                  {motorcycle.identifier} · {motorcycle.color}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge {...unitStatus(motorcycle.status)} />
                <Link
                  href={`/taller/historial?identificador=${encodeURIComponent(motorcycle.identifier)}`}
                  className="font-medium text-accent hover:underline"
                >
                  Historial
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function CommercialHistory({ history }: { history: CustomerHistory }) {
  const empty =
    history.opportunities.length === 0 &&
    history.quotations.length === 0 &&
    history.reservations.length === 0 &&
    history.sales.length === 0;

  return (
    <Section title="Historial comercial">
      {empty ? (
        <EmptyState
          title="Sin movimientos comerciales"
          description="Las oportunidades, cotizaciones, reservas y ventas del cliente aparecerán aquí."
        />
      ) : (
        <ul className="divide-y divide-line">
          {history.sales.map((sale) => (
            <HistoryRow
              key={sale.id}
              href={`/ventas/${sale.id}`}
              title={`Venta ${sale.number}`}
              detail={`${sale.unit.description} · ${formatMoney(sale.total)} · ${formatDate(sale.confirmedAt)}`}
              status={saleStatus(sale.status)}
            />
          ))}
          {history.reservations.map((reservation) => (
            <HistoryRow
              key={reservation.id}
              href={`/ventas/reservas/${reservation.id}`}
              title="Reserva"
              detail={`${reservation.unit.description} · ${formatDate(reservation.requestedAt)}`}
              status={reservationStatus(reservation.status)}
            />
          ))}
          {history.opportunities.map((opportunity) => (
            <HistoryRow
              key={opportunity.id}
              href={`/ventas/oportunidades/${opportunity.id}`}
              title={`Oportunidad ${opportunity.number}`}
              detail={`${opportunity.interest} · ${opportunity.seller.name} · ${formatDate(opportunity.createdAt)}`}
              status={opportunityStage(opportunity.stage)}
            />
          ))}
          {history.quotations.map((quotation) => (
            <HistoryRow
              key={quotation.id}
              href={`/ventas/cotizaciones/${quotation.id}`}
              title={`Cotización ${quotation.number}`}
              detail={`${quotation.motorcycleDescription} · ${formatMoney(quotation.total)} · ${formatDate(quotation.createdAt)}`}
              status={quotationStatus(quotation.status)}
            />
          ))}
        </ul>
      )}
    </Section>
  );
}

type HistoryRowProps = {
  href: string;
  title: string;
  detail: string;
  status: ReturnType<typeof saleStatus>;
};

function HistoryRow({ href, title, detail, status }: HistoryRowProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div>
        <Link href={href} className="font-medium text-accent hover:underline">
          {title}
        </Link>
        <p className="text-muted">{detail}</p>
      </div>
      <StatusBadge {...status} />
    </li>
  );
}
