import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ServiceOrderSummary } from '../types';
import { OrderTable } from './order-table';

const order: ServiceOrderSummary = {
  id: 'o1',
  number: 'OS-000001',
  motorcycleId: 'm1',
  motorcycleIdentifier: 'JKAEXK40ABN000101',
  motorcycleDescription: 'Kawasaki Ninja 400 2026',
  ownerId: 'c1',
  ownerName: 'Marco Ruiz',
  reason: 'Revisión general',
  status: 'waiting_for_parts',
  technicianId: null,
  technicianName: null,
  createdAt: '2026-11-07T12:00:00Z',
};

describe('OrderTable', () => {
  it('links the order, shows the technician and the status label', () => {
    render(<OrderTable orders={[order]} />);

    expect(screen.getByRole('link', { name: 'OS-000001' })).toHaveAttribute('href', '/taller/o1');
    expect(screen.getByText('Sin asignar')).toBeInTheDocument();
    expect(screen.getByText('Espera de repuesto')).toBeInTheDocument();
  });

  it('distinguishes an empty workshop from an empty filter', () => {
    const { rerender } = render(<OrderTable orders={[]} />);
    expect(screen.getByText('Todavía no hay órdenes de servicio')).toBeInTheDocument();

    rerender(<OrderTable orders={[]} filtered />);
    expect(screen.getByText('Sin órdenes con ese filtro')).toBeInTheDocument();
  });
});
