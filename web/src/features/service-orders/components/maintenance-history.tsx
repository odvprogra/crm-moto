import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate, formatMoney } from '@/lib/format';
import type { MaintenanceRecord } from '../types';

export function MaintenanceHistory({
  records,
  identifier,
}: {
  records: MaintenanceRecord[];
  identifier: string;
}) {
  if (records.length === 0) {
    return (
      <EmptyState
        title="Sin servicios registrados"
        description={`No hay mantenimientos entregados para ${identifier}. El historial se completa al entregar una orden.`}
      />
    );
  }

  return (
    <ol className="flex flex-col gap-4">
      {records.map((record) => (
        <li key={record.id} className="rounded-sm border border-line bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Link
              href={`/taller/${record.serviceOrderId}`}
              className="text-heading font-semibold text-accent hover:underline"
            >
              {record.orderNumber}
            </Link>
            <span className="text-muted">
              {formatDate(record.deliveredAt)} · {record.mileageKm} km
            </span>
          </div>
          <p className="text-muted">
            {record.motorcycleDescription} · {record.ownerName}
            {record.technicianName && ` · Técnico: ${record.technicianName}`}
          </p>
          <p className="mt-3">
            <span className="font-medium">Motivo:</span> {record.reason}
          </p>
          {record.diagnosis && (
            <p>
              <span className="font-medium">Diagnóstico:</span> {record.diagnosis}
            </p>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-medium">Trabajos</p>
              <ul className="list-disc pl-5">
                {record.works.map((work) => (
                  <li key={work}>{work}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-medium">Repuestos</p>
              {record.parts.length === 0 ? (
                <p className="text-muted">Sin repuestos</p>
              ) : (
                <ul className="list-disc pl-5">
                  {record.parts.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <p className="mt-3 text-right font-semibold">{formatMoney(record.total)}</p>
        </li>
      ))}
    </ol>
  );
}
