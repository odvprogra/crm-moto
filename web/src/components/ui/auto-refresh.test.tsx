import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoRefresh } from './auto-refresh';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  refresh.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AutoRefresh', () => {
  it('refreshes the page on every interval and stops after the last attempt', () => {
    render(<AutoRefresh intervalMs={1000} attempts={3} />);

    expect(screen.getByRole('status')).toHaveTextContent('se actualiza sola');
    expect(refresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);
    expect(refresh).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(5000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('stops refreshing when the page no longer shows it', () => {
    const { unmount } = render(<AutoRefresh intervalMs={1000} />);

    unmount();
    vi.advanceTimersByTime(5000);

    expect(refresh).not.toHaveBeenCalled();
  });
});
