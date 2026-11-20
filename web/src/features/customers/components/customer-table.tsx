import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { customerType } from '@/lib/labels';
import type { Customer } from '../types';

type CustomerTableProps = {
  customers: Customer[];
  search?: string;
};

export function CustomerTable({ customers, search }: CustomerTableProps) {
  if (customers.length === 0) {
    return search ? (
      <EmptyState
        title="Sin resultados"
        description={`No encontramos clientes que coincidan con "${search}". Prueba con otro nombre, documento o teléfono.`}
      />
    ) : (
      <EmptyState
        title="Todavía no hay clientes"
        description="Registra al primer cliente o prospecto para empezar a cotizar motos."
        action={<ButtonLink href="/clientes/nuevo">Registrar cliente</ButtonLink>}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Nombre
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Tipo
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Documento
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Teléfono
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id} className="border-b border-line hover:bg-surface">
              <td className="px-3 py-2">
                <Link
                  href={`/clientes/${customer.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  {customer.fullName}
                </Link>
              </td>
              <td className="px-3 py-2">
                <StatusBadge {...customerType(customer.type)} />
              </td>
              <td className="px-3 py-2">{customer.documentId ?? 'Sin documento'}</td>
              <td className="px-3 py-2">{customer.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
