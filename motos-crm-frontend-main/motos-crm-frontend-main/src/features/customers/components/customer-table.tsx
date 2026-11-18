import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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
        description="Registra al primer cliente para empezar a cargar sus motos y mantenimientos."
        action={<ButtonLink href="/clientes/nuevo">Registrar cliente</ButtonLink>}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Nombre
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Documento
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Teléfono
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id} className="border-b border-line last:border-b-0">
              <td className="px-4 py-3">
                <Link
                  href={`/clientes/${customer.id}`}
                  className="font-medium text-brand hover:underline"
                >
                  {customer.fullName}
                </Link>
              </td>
              <td className="px-4 py-3">{customer.documentId}</td>
              <td className="px-4 py-3">{customer.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
