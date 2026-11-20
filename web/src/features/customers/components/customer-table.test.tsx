import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Customer } from '../types';
import { CustomerTable } from './customer-table';

const juan: Customer = {
  id: 'c1',
  type: 'customer',
  fullName: 'Juan Pérez',
  documentId: '1234567',
  phone: '70012345',
  email: null,
  interest: null,
  createdAt: '2026-10-16T12:00:00Z',
  updatedAt: '2026-10-16T12:00:00Z',
};

describe('CustomerTable', () => {
  it('links each customer to its detail page and shows its type', () => {
    render(
      <CustomerTable
        customers={[juan, { ...juan, id: 'c2', type: 'prospect', documentId: null }]}
      />,
    );

    expect(screen.getAllByRole('link', { name: 'Juan Pérez' })[0]).toHaveAttribute(
      'href',
      '/clientes/c1',
    );
    expect(screen.getByRole('cell', { name: '1234567' })).toBeInTheDocument();
    expect(screen.getByText('Prospecto')).toBeInTheDocument();
    expect(screen.getByText('Sin documento')).toBeInTheDocument();
  });

  it('invites to register the first customer when there are none', () => {
    render(<CustomerTable customers={[]} />);

    expect(screen.getByText('Todavía no hay clientes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar cliente' })).toHaveAttribute(
      'href',
      '/clientes/nuevo',
    );
  });

  it('explains that the search had no results', () => {
    render(<CustomerTable customers={[]} search="zzz" />);

    expect(screen.getByText('Sin resultados')).toBeInTheDocument();
    expect(screen.getByText(/"zzz"/)).toBeInTheDocument();
  });
});
