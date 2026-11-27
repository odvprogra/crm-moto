import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Opportunity, OpportunitySummary, Seller } from '../types';
import { OpportunityActions, StageProgress } from './opportunity-details';
import { PipelineBoard } from './opportunity-views';
import { SellerTable } from './seller-table';

const summary: OpportunitySummary = {
  id: 'o1',
  number: 'OPO-000001',
  customerId: 'c1',
  customerName: 'Lucía Pardo',
  seller: { id: 's1', name: 'Ana Rojas' },
  source: 'whatsapp',
  interest: 'Yamaha MT-03 azul',
  budget: 45000,
  paymentPreference: 'cash',
  stage: 'test_drive',
  lastActivityAt: null,
  createdAt: '2026-11-20T14:00:00Z',
  updatedAt: '2026-11-22T14:00:00Z',
  closedAt: null,
};

const opportunity: Opportunity = {
  ...summary,
  quotedAt: null,
  saleId: null,
  lostReason: null,
  activities: [],
  quotations: [],
};

const noop = async () => ({});

describe('PipelineBoard', () => {
  it('places each opportunity in the column of its stage with the stage totals', () => {
    render(
      <PipelineBoard
        opportunities={[summary]}
        pipeline={[{ stage: 'test_drive', count: 1, budget: 45000 }]}
      />,
    );

    const column = screen.getByRole('region', { name: 'Etapa Prueba de manejo' });
    expect(within(column).getByRole('link', { name: /Lucía Pardo/ })).toHaveAttribute(
      'href',
      '/ventas/oportunidades/o1',
    );
    expect(within(column).getByText(/Ana Rojas/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Etapa Nueva' })).getByText('Vacía'),
    ).toBeInTheDocument();
  });

  it('invites to open the first opportunity when there are none', () => {
    render(<PipelineBoard opportunities={[]} pipeline={[]} />);

    expect(screen.getByText('No hay oportunidades abiertas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nueva oportunidad' })).toBeInTheDocument();
  });
});

describe('StageProgress', () => {
  it('marks the current stage', () => {
    render(<StageProgress stage="qualified" />);

    expect(screen.getByText('Calificada')).toHaveAttribute('aria-current', 'step');
  });
});

describe('OpportunityActions', () => {
  it('offers negotiation only after the opportunity was quoted', () => {
    const { rerender } = render(
      <OpportunityActions opportunity={opportunity} logActivity={noop} move={noop} lose={noop} />,
    );
    const stageSelect = screen.getByLabelText('Nueva etapa');
    expect(
      within(stageSelect).queryByRole('option', { name: 'Negociación' }),
    ).not.toBeInTheDocument();
    expect(within(stageSelect).getByRole('option', { name: 'Contactada' })).toBeInTheDocument();

    rerender(
      <OpportunityActions
        opportunity={{ ...opportunity, stage: 'quoted', quotedAt: '2026-11-22T14:00:00Z' }}
        logActivity={noop}
        move={noop}
        lose={noop}
      />,
    );
    const options = within(screen.getByLabelText('Nueva etapa')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Negociación']);
  });

  it('shows the seller reassignment only when it is allowed', () => {
    render(
      <OpportunityActions
        opportunity={opportunity}
        sellers={[{ id: 's2', fullName: 'Luis Vaca' }]}
        logActivity={noop}
        move={noop}
        lose={noop}
        reassign={noop}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Reasignar vendedor' })).toBeInTheDocument();
  });
});

describe('SellerTable', () => {
  it('shows the conversion of the month for each seller', () => {
    const sellers: Seller[] = [
      {
        id: 's1',
        fullName: 'Ana Rojas',
        isActive: true,
        openOpportunities: 4,
        wonThisMonth: 3,
        lostThisMonth: 1,
        salesThisMonth: 3,
        revenueThisMonth: 150000,
      },
    ];
    render(<SellerTable sellers={sellers} />);

    const row = screen.getByRole('row', { name: /Ana Rojas/ });
    expect(within(row).getByText('75 %')).toBeInTheDocument();
  });
});
