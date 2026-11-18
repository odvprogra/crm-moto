import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney } from './format';

describe('formatDate', () => {
  it('shows the date in Bolivia time', () => {
    expect(formatDate('2026-10-16T02:00:00Z')).toMatch(/15.*oct.*2026/i);
  });
});

describe('formatMoney', () => {
  it('formats amounts in bolivianos', () => {
    expect(formatMoney(1250.5)).toMatch(/Bs/);
  });
});
