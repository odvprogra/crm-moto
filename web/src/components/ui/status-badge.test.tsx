import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { orderStatus } from '@/lib/labels';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it('shows the label of the status next to a decorative mark', () => {
    const { container } = render(<StatusBadge {...orderStatus('in_progress')} />);

    expect(screen.getByText('En proceso')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('stresses the states that need attention with weight instead of color', () => {
    render(<StatusBadge {...orderStatus('waiting_for_parts')} />);

    expect(screen.getByText('Espera de repuesto')).toHaveClass('font-semibold');
  });

  it('falls back to the raw status when it is unknown', () => {
    render(<StatusBadge {...orderStatus('archived')} />);

    expect(screen.getByText('archived')).toBeInTheDocument();
  });
});
