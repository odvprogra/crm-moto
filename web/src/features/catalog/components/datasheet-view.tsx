import { ActionForm } from '@/components/ui/action-form';
import { DetailsList, Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import type { FormAction } from '@/lib/action-state';
import { formatMoney, formatNumber } from '@/lib/format';
import { unitStatus } from '@/lib/labels';
import type { Datasheet, TechnicalSpecs } from '../types';

const NOT_PROVIDED = '—';

function measure(value: number | null, unit: string): string {
  return value === null ? NOT_PROVIDED : `${formatNumber(value)} ${unit}`;
}

function hasSpecs(specs: TechnicalSpecs): boolean {
  return Object.values(specs).some((value) => value !== null);
}

export function DatasheetView({ datasheet }: { datasheet: Datasheet }) {
  const { specs } = datasheet;
  const highlights = specs.highlights
    ?.split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <Section title={datasheet.unitId ? 'Unidad' : 'Versión'}>
        <DetailsList
          items={[
            { label: 'Marca y modelo', value: `${datasheet.brand} ${datasheet.model}` },
            { label: 'Versión', value: datasheet.version },
            { label: 'Categoría', value: datasheet.category ?? NOT_PROVIDED },
            {
              label: datasheet.unitId ? 'Precio' : 'Precio base',
              value: formatMoney(datasheet.price),
            },
            ...(datasheet.unitId
              ? [
                  { label: 'VIN', value: datasheet.vin ?? NOT_PROVIDED },
                  { label: 'Color', value: datasheet.color ?? NOT_PROVIDED },
                  { label: 'Año', value: datasheet.year ? String(datasheet.year) : NOT_PROVIDED },
                  {
                    label: 'Estado',
                    value: datasheet.status ? (
                      <StatusBadge {...unitStatus(datasheet.status)} />
                    ) : (
                      NOT_PROVIDED
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Section>
      {!hasSpecs(specs) && (
        <p className="rounded-sm border border-dashed border-line px-4 py-3 text-muted">
          Esta versión todavía no tiene la ficha técnica completa. El administrador puede cargarla
          desde el catálogo.
        </p>
      )}
      <Section title="Motor y transmisión">
        <DetailsList
          items={[
            { label: 'Motor', value: specs.engineType ?? NOT_PROVIDED },
            { label: 'Cilindrada', value: `${datasheet.engineCc} cc` },
            { label: 'Potencia', value: measure(specs.powerHp, 'HP') },
            { label: 'Torque', value: measure(specs.torqueNm, 'Nm') },
            { label: 'Transmisión', value: specs.transmission ?? NOT_PROVIDED },
            { label: 'Alimentación', value: specs.fuelSystem ?? NOT_PROVIDED },
            { label: 'Refrigeración', value: specs.cooling ?? NOT_PROVIDED },
            { label: 'Arranque', value: specs.startSystem ?? NOT_PROVIDED },
          ]}
        />
      </Section>
      <Section title="Chasis">
        <DetailsList
          items={[
            { label: 'Freno delantero', value: specs.frontBrake ?? NOT_PROVIDED },
            { label: 'Freno trasero', value: specs.rearBrake ?? NOT_PROVIDED },
            { label: 'Neumáticos', value: specs.tires ?? NOT_PROVIDED },
          ]}
        />
      </Section>
      <Section title="Dimensiones y capacidades">
        <DetailsList
          items={[
            { label: 'Tanque de combustible', value: measure(specs.fuelCapacityLiters, 'L') },
            { label: 'Peso', value: measure(specs.weightKg, 'kg') },
            { label: 'Altura del asiento', value: measure(specs.seatHeightMm, 'mm') },
            { label: 'Velocidad máxima', value: measure(specs.topSpeedKmh, 'km/h') },
          ]}
        />
      </Section>
      {highlights && highlights.length > 0 && (
        <Section title="Equipamiento destacado">
          <ul className="list-disc pl-5">
            {highlights.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

export function SpecsForm({ specs, action }: { specs: TechnicalSpecs; action: FormAction }) {
  const number = (value: number | null) => (value === null ? '' : String(value));

  return (
    <ActionForm
      action={action}
      submitLabel="Guardar ficha técnica"
      pendingLabel="Guardando…"
      successMessage="Ficha técnica guardada."
      className="rounded-sm border border-line bg-surface p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField
          label="Motor"
          name="engineType"
          maxLength={80}
          defaultValue={specs.engineType ?? ''}
          placeholder="Bicilíndrico, 4 tiempos"
        />
        <TextField
          label="Potencia (HP)"
          name="powerHp"
          type="number"
          min={0}
          step="0.1"
          defaultValue={number(specs.powerHp)}
        />
        <TextField
          label="Torque (Nm)"
          name="torqueNm"
          type="number"
          min={0}
          step="0.1"
          defaultValue={number(specs.torqueNm)}
        />
        <TextField
          label="Transmisión"
          name="transmission"
          maxLength={60}
          defaultValue={specs.transmission ?? ''}
          placeholder="6 velocidades"
        />
        <TextField
          label="Alimentación"
          name="fuelSystem"
          maxLength={60}
          defaultValue={specs.fuelSystem ?? ''}
          placeholder="Inyección electrónica"
        />
        <TextField
          label="Refrigeración"
          name="cooling"
          maxLength={40}
          defaultValue={specs.cooling ?? ''}
        />
        <TextField
          label="Arranque"
          name="startSystem"
          maxLength={40}
          defaultValue={specs.startSystem ?? ''}
        />
        <TextField
          label="Freno delantero"
          name="frontBrake"
          maxLength={80}
          defaultValue={specs.frontBrake ?? ''}
        />
        <TextField
          label="Freno trasero"
          name="rearBrake"
          maxLength={80}
          defaultValue={specs.rearBrake ?? ''}
        />
        <TextField
          label="Neumáticos"
          name="tires"
          maxLength={80}
          defaultValue={specs.tires ?? ''}
          placeholder="110/70-17 · 150/60-17"
        />
        <TextField
          label="Tanque (L)"
          name="fuelCapacityLiters"
          type="number"
          min={0}
          step="0.1"
          defaultValue={number(specs.fuelCapacityLiters)}
        />
        <TextField
          label="Peso (kg)"
          name="weightKg"
          type="number"
          min={0}
          step="0.1"
          defaultValue={number(specs.weightKg)}
        />
        <TextField
          label="Altura del asiento (mm)"
          name="seatHeightMm"
          type="number"
          min={0}
          step="1"
          defaultValue={number(specs.seatHeightMm)}
        />
        <TextField
          label="Velocidad máxima (km/h)"
          name="topSpeedKmh"
          type="number"
          min={0}
          step="1"
          defaultValue={number(specs.topSpeedKmh)}
        />
      </div>
      <TextAreaField
        label="Equipamiento destacado"
        name="highlights"
        maxLength={1000}
        rows={4}
        defaultValue={specs.highlights ?? ''}
        hint="Una característica por línea."
      />
    </ActionForm>
  );
}
