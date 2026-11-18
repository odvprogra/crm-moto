import { formatDate } from '@/lib/format';
import type { Customer } from '../types';

export function CustomerDetails({ customer }: { customer: Customer }) {
  const rows = [
    { label: 'Documento', value: customer.documentId },
    { label: 'Teléfono', value: customer.phone },
    { label: 'Correo', value: customer.email ?? 'Sin correo' },
    { label: 'Registrado', value: formatDate(customer.createdAt) },
  ];

  return (
    <dl className="grid max-w-xl gap-4 rounded-lg border border-line bg-surface p-6 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="text-sm text-muted">{row.label}</dt>
          <dd className="font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
