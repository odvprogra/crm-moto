import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Part } from '../types';
import { PartTable } from './part-table';

const filter: Part = {
  id: 'p1',
  code: 'FIL-AIR-01',
  name: 'Filtro de aire',
  unitPrice: 70,
  stock: 3,
  reserved: 0,
  available: 3,
  minimumStock: 4,
  isLowStock: true,
  createdAt: '2026-11-07T12:00:00Z',
  updatedAt: '2026-11-07T12:00:00Z',
};

describe('PartTable', () => {
  it('warns when a part is below its minimum stock', () => {
    render(
      <PartTable parts={[filter, { ...filter, id: 'p2', name: 'Bujía', isLowStock: false }]} />,
    );

    expect(screen.getByRole('link', { name: 'Filtro de aire' })).toHaveAttribute(
      'href',
      '/repuestos/p1',
    );
    expect(screen.getAllByText('Bajo mínimo (4)')).toHaveLength(1);
  });

  it('explains when there are no parts', () => {
    render(<PartTable parts={[]} />);

    expect(screen.getByText('No hay repuestos registrados')).toBeInTheDocument();
  });
});
