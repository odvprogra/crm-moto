import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Customer } from '../types';
import { CustomerTable } from './customer-table';

const juan: Customer = {
  id: 'c1',
  fullName: 'Juan Pérez',
  documentId: '1234567',
  phone: '70012345',
  email: null,
  createdAt: '2026-10-16T12:00:00Z',
  updatedAt: '2026-10-16T12:00:00Z',
};

describe('CustomerTable', () => {
  it('links each customer to its detail page', () => {
    render(<CustomerTable customers={[juan]} />);

    expect(screen.getByRole('link', { name: 'Juan Pérez' })).toHaveAttribute(
      'href',
      '/clientes/c1',
    );
    expect(screen.getByRole('cell', { name: '1234567' })).toBeInTheDocument();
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
