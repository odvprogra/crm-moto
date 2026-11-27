import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Datasheet, TechnicalSpecs } from '../types';
import { DatasheetView } from './datasheet-view';

const emptySpecs: TechnicalSpecs = {
  engineType: null,
  powerHp: null,
  torqueNm: null,
  transmission: null,
  fuelSystem: null,
  cooling: null,
  startSystem: null,
  frontBrake: null,
  rearBrake: null,
  tires: null,
  fuelCapacityLiters: null,
  weightKg: null,
  seatHeightMm: null,
  topSpeedKmh: null,
  highlights: null,
};

const datasheet: Datasheet = {
  versionId: 'v1',
  brand: 'Kawasaki',
  model: 'Ninja 400',
  category: 'Deportiva',
  version: 'ABS',
  engineCc: 399,
  price: 52900,
  unitId: 'u1',
  vin: 'JKAEXK40ABN000101',
  color: 'Verde',
  year: 2026,
  status: 'available',
  specs: {
    ...emptySpecs,
    powerHp: 45,
    transmission: '6 velocidades',
    highlights: 'Frenos ABS\nEmbrague asistido',
  },
  generatedAt: '2026-11-23T15:00:00Z',
  title: 'Kawasaki Ninja 400 ABS',
};

describe('DatasheetView', () => {
  it('shows the unit, the specs with their units and the highlights', () => {
    render(<DatasheetView datasheet={datasheet} />);

    expect(screen.getByText('JKAEXK40ABN000101')).toBeInTheDocument();
    expect(screen.getByText('45 HP')).toBeInTheDocument();
    expect(screen.getByText('399 cc')).toBeInTheDocument();
    expect(screen.getByText('Embrague asistido')).toBeInTheDocument();
  });

  it('warns when the version has no datasheet yet', () => {
    render(
      <DatasheetView datasheet={{ ...datasheet, unitId: null, vin: null, specs: emptySpecs }} />,
    );

    expect(screen.getByText(/todavía no tiene la ficha técnica completa/)).toBeInTheDocument();
    expect(screen.getByText('Precio base')).toBeInTheDocument();
  });
});
