import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { SectionNav } from '@/components/ui/section-nav';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate, formatMoney } from '@/lib/format';
import { quotationStatus, reservationStatus, saleStatus, type StatusInfo } from '@/lib/labels';
import type { QuotationSummary, Reservation, Sale } from '../types';

export function SalesNav() {
  return (
    <SectionNav
      label="Secciones de ventas"
      items={[
        { href: '/ventas/oportunidades', label: 'Oportunidades' },
        { href: '/ventas/cotizaciones', label: 'Cotizaciones' },
        { href: '/ventas/reservas', label: 'Reservas' },
        { href: '/ventas', label: 'Ventas' },
        { href: '/ventas/vendedores', label: 'Vendedores' },
      ]}
    />
  );
}

type Row = { id: string; href: string; cells: ReactNode[]; status: StatusInfo };

function Table({ headers, rows }: { headers: string[]; rows: Row[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 font-medium">
              Estado
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line hover:bg-surface">
              {row.cells.map((cell, index) => (
                <td key={index} className="px-3 py-2">
                  {index === 0 ? (
                    <Link href={row.href} className="font-medium text-accent hover:underline">
                      {cell}
                    </Link>
                  ) : (
                    cell
                  )}
                </td>
              ))}
              <td className="px-3 py-2">
                <StatusBadge {...row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QuotationTable({
  quotations,
  filtered,
}: {
  quotations: QuotationSummary[];
  filtered?: boolean;
}) {
  if (quotations.length === 0) {
    return (
      <EmptyState
        title={filtered ? 'Sin resultados' : 'Todavía no hay cotizaciones'}
        description={
          filtered
            ? 'No hay cotizaciones que coincidan con la búsqueda.'
            : 'Crea la primera cotización desde aquí o desde la ficha de un cliente.'
        }
      />
    );
  }

  return (
    <Table
      headers={['Número', 'Cliente', 'Motocicleta', 'Vendedor', 'Total', 'Válida hasta']}
      rows={quotations.map((quotation) => ({
        id: quotation.id,
        href: `/ventas/cotizaciones/${quotation.id}`,
        cells: [
          quotation.number,
          quotation.customerName,
          quotation.motorcycleDescription,
          quotation.seller.name,
          formatMoney(quotation.total),
          formatDate(quotation.validUntil),
        ],
        status: quotationStatus(quotation.status),
      }))}
    />
  );
}

export function ReservationTable({ reservations }: { reservations: Reservation[] }) {
  if (reservations.length === 0) {
    return (
      <EmptyState
        title="No hay reservas"
        description="Una reserva se crea al aceptar una cotización y dura 48 horas."
      />
    );
  }

  return (
    <Table
      headers={['Motocicleta', 'Cliente', 'Vendedor', 'Solicitada', 'Vence']}
      rows={reservations.map((reservation) => ({
        id: reservation.id,
        href: `/ventas/reservas/${reservation.id}`,
        cells: [
          reservation.unit.description,
          reservation.customerName,
          reservation.seller.name,
          formatDate(reservation.requestedAt),
          reservation.expiresAt ? formatDate(reservation.expiresAt) : '—',
        ],
        status: reservationStatus(reservation.status),
      }))}
    />
  );
}

export function SaleTable({ sales, filtered }: { sales: Sale[]; filtered?: boolean }) {
  if (sales.length === 0) {
    return (
      <EmptyState
        title={filtered ? 'Sin resultados' : 'Todavía no hay ventas'}
        description={
          filtered
            ? 'No hay ventas que coincidan con la búsqueda.'
            : 'Las ventas se confirman desde una reserva activa.'
        }
      />
    );
  }

  return (
    <Table
      headers={['Número', 'Cliente', 'Motocicleta', 'Vendedor', 'Total', 'Confirmada']}
      rows={sales.map((sale) => ({
        id: sale.id,
        href: `/ventas/${sale.id}`,
        cells: [
          sale.number,
          sale.customerName,
          sale.unit.description,
          sale.seller.name,
          formatMoney(sale.total),
          formatDate(sale.confirmedAt),
        ],
        status: saleStatus(sale.status),
      }))}
    />
  );
}
