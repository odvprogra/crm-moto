import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RecentOrders, SummaryCards } from './summary';

describe('SummaryCards', () => {
  it('shows the sales and workshop indicators', () => {
    render(
      <SummaryCards
        sales={{
          salesThisMonth: 14,
          revenueThisMonth: 700000,
          deliveredThisMonth: 21,
          activeReservations: 2,
          openQuotations: 5,
          openOpportunities: 4,
        }}
        workshop={{ activeOrders: 9, byStatus: [], recentOrders: [] }}
      />,
    );

    expect(screen.getByText('Ventas del mes').nextSibling).toHaveTextContent('14');
    expect(screen.getByText('Órdenes activas').nextSibling).toHaveTextContent('9');
    expect(screen.getByText('Motos entregadas').nextSibling).toHaveTextContent('21');
  });

  it('hides the sales indicators for roles without access', () => {
    render(
      <SummaryCards sales={null} workshop={{ activeOrders: 3, byStatus: [], recentOrders: [] }} />,
    );

    expect(screen.queryByText('Ventas del mes')).not.toBeInTheDocument();
    expect(screen.getByText('Órdenes activas')).toBeInTheDocument();
  });
});

describe('RecentOrders', () => {
  it('links each order and shows its status label', () => {
    render(
      <RecentOrders
        orders={[
          {
            id: 'o1',
            number: 'OS-000001',
            motorcycleDescription: 'Kawasaki Ninja 400 2026',
            ownerName: 'Marco Ruiz',
            reason: 'Revisión general',
            status: 'in_progress',
            createdAt: '2026-11-07T12:00:00Z',
          },
        ]}
      />,
    );

    expect(screen.getByRole('link', { name: 'Marco Ruiz' })).toHaveAttribute('href', '/taller/o1');
    expect(screen.getByText('En proceso')).toBeInTheDocument();
  });
});
