import Link from 'next/link';
import { DetailsList, Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { PAYMENT_METHODS, quotationStatus, reservationStatus, saleStatus } from '@/lib/labels';
import type { Quotation, Reservation, Sale } from '../types';

const DISCOUNT_LABELS: Record<Quotation['discountType'], string> = {
  none: 'Sin descuento',
  percentage: 'Porcentaje',
  amount: 'Monto fijo',
};

function OpportunityLink({ id }: { id: string | null }) {
  return id ? (
    <Link href={`/ventas/oportunidades/${id}`} className="text-accent hover:underline">
      Ver oportunidad
    </Link>
  ) : (
    'Sin oportunidad'
  );
}

function DatasheetLink({ unitId }: { unitId: string }) {
  return (
    <a href={`/catalogo/motos/${unitId}/ficha`} className="text-accent hover:underline">
      Descargar ficha técnica (PDF)
    </a>
  );
}

export function QuotationDetails({ quotation }: { quotation: Quotation }) {
  return (
    <div className="flex flex-col gap-5">
      <Section title="Cotización">
        <DetailsList
          items={[
            { label: 'Estado', value: <StatusBadge {...quotationStatus(quotation.status)} /> },
            {
              label: 'Cliente',
              value: (
                <Link
                  href={`/clientes/${quotation.customerId}`}
                  className="text-accent hover:underline"
                >
                  {quotation.customerName}
                </Link>
              ),
            },
            {
              label: 'Motocicleta',
              value: `${quotation.unit.description} · ${quotation.unit.color}`,
            },
            { label: 'VIN', value: quotation.unit.identifier },
            { label: 'Vendedor', value: quotation.seller.name },
            { label: 'Oportunidad', value: <OpportunityLink id={quotation.opportunityId} /> },
            { label: 'Ficha técnica', value: <DatasheetLink unitId={quotation.unit.unitId} /> },
            { label: 'Creada', value: formatDate(quotation.createdAt) },
            { label: 'Válida hasta', value: formatDate(quotation.validUntil) },
          ]}
        />
      </Section>
      <Section title="Detalle de precios">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line text-caption text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Concepto
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Cantidad
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Importe
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-line hover:bg-surface">
                <td className="px-3 py-2">{quotation.unit.description}</td>
                <td className="px-3 py-2">1</td>
                <td className="px-3 py-2 text-right">{formatMoney(quotation.unit.price)}</td>
              </tr>
              {quotation.items.map((item) => (
                <tr key={item.id} className="border-b border-line">
                  <td className="px-3 py-2">{item.description}</td>
                  <td className="px-3 py-2">{item.quantity}</td>
                  <td className="px-3 py-2 text-right">{formatMoney(item.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-3 py-2" colSpan={2}>
                  Subtotal
                </td>
                <td className="px-3 py-2 text-right">{formatMoney(quotation.subtotal)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2" colSpan={2}>
                  Descuento ({DISCOUNT_LABELS[quotation.discountType]}
                  {quotation.discountType === 'percentage' ? ` ${quotation.discountValue}%` : ''})
                </td>
                <td className="px-3 py-2 text-right">− {formatMoney(quotation.discountAmount)}</td>
              </tr>
              <tr className="border-t border-line font-semibold">
                <td className="px-3 py-2" colSpan={2}>
                  Total
                </td>
                <td className="px-3 py-2 text-right">{formatMoney(quotation.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Section>
    </div>
  );
}

export function ReservationDetails({ reservation }: { reservation: Reservation }) {
  return (
    <Section title="Reserva">
      <DetailsList
        items={[
          { label: 'Estado', value: <StatusBadge {...reservationStatus(reservation.status)} /> },
          {
            label: 'Cliente',
            value: (
              <Link
                href={`/clientes/${reservation.customerId}`}
                className="text-accent hover:underline"
              >
                {reservation.customerName}
              </Link>
            ),
          },
          {
            label: 'Motocicleta',
            value: `${reservation.unit.description} · ${reservation.unit.color}`,
          },
          { label: 'VIN', value: reservation.unit.identifier },
          { label: 'Vendedor', value: reservation.seller.name },
          { label: 'Solicitada', value: formatDateTime(reservation.requestedAt) },
          {
            label: 'Vence',
            value: reservation.expiresAt ? formatDateTime(reservation.expiresAt) : '—',
          },
          ...(reservation.reason ? [{ label: 'Motivo', value: reservation.reason }] : []),
          {
            label: 'Cotización',
            value: (
              <Link
                href={`/ventas/cotizaciones/${reservation.quotationId}`}
                className="text-accent hover:underline"
              >
                Ver cotización
              </Link>
            ),
          },
        ]}
      />
    </Section>
  );
}

export function SaleDetails({ sale }: { sale: Sale }) {
  return (
    <Section title="Venta">
      <DetailsList
        items={[
          { label: 'Estado', value: <StatusBadge {...saleStatus(sale.status)} /> },
          {
            label: 'Cliente',
            value: (
              <Link href={`/clientes/${sale.customerId}`} className="text-accent hover:underline">
                {sale.customerName}
              </Link>
            ),
          },
          { label: 'Motocicleta', value: `${sale.unit.description} · ${sale.unit.color}` },
          { label: 'VIN', value: sale.unit.identifier },
          { label: 'Vendedor', value: sale.seller.name },
          { label: 'Oportunidad', value: <OpportunityLink id={sale.opportunityId} /> },
          { label: 'Ficha técnica', value: <DatasheetLink unitId={sale.unit.unitId} /> },
          { label: 'Total', value: formatMoney(sale.total) },
          {
            label: 'Pago (simulado)',
            value: `${PAYMENT_METHODS[sale.paymentMethod] ?? sale.paymentMethod} · ${sale.paymentReference}`,
          },
          { label: 'Confirmada', value: formatDateTime(sale.confirmedAt) },
          ...(sale.deliveredAt
            ? [{ label: 'Entregada', value: formatDateTime(sale.deliveredAt) }]
            : []),
          ...(sale.deliveryNotes ? [{ label: 'Notas de entrega', value: sale.deliveryNotes }] : []),
          ...(sale.ownerAssignedAt
            ? [{ label: 'Propietario registrado', value: formatDateTime(sale.ownerAssignedAt) }]
            : []),
          ...(sale.cancelReason
            ? [{ label: 'Motivo de cancelación', value: sale.cancelReason }]
            : []),
        ]}
      />
    </Section>
  );
}
