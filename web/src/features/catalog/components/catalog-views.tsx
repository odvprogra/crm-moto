import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMoney } from '@/lib/format';
import { unitStatus } from '@/lib/labels';
import type { Model, Unit } from '../types';

export function ModelGrid({ models }: { models: Model[] }) {
  if (models.length === 0) {
    return (
      <EmptyState
        title="El catálogo está vacío"
        description="El administrador puede registrar marcas, modelos y versiones."
      />
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {models.map((model) => (
        <li key={model.id} className="rounded-sm border border-line bg-surface p-4">
          <p className="text-overline font-semibold tracking-wide text-muted uppercase">
            {model.brandName}
          </p>
          <p className="text-heading font-semibold">{model.name}</p>
          {model.category && <p className="text-muted">{model.category}</p>}
          <ul className="mt-2 divide-y divide-line">
            {model.versions.map((version) => (
              <li key={version.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  <Link
                    href={`/catalogo/modelos/${model.id}/versiones/${version.id}`}
                    className="font-medium text-accent hover:underline"
                  >
                    {version.name} · {version.engineCc} cc
                  </Link>
                  <span className="block text-muted">{formatMoney(version.basePrice)}</span>
                </span>
                <span
                  className={version.availableUnits > 0 ? 'font-medium text-ink' : 'text-muted'}
                >
                  {version.availableUnits} disponibles
                </span>
              </li>
            ))}
            {model.versions.length === 0 && <li className="py-2 text-muted">Sin versiones</li>}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function UnitTable({ units, filtered }: { units: Unit[]; filtered?: boolean }) {
  return (
    <Section title="Unidades">
      {units.length === 0 ? (
        <EmptyState
          title={filtered ? 'Sin resultados' : 'No hay unidades registradas'}
          description={
            filtered ? 'Prueba con otro filtro o VIN.' : 'Registra la primera unidad con su VIN.'
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line text-caption text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Motocicleta
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  VIN o serie
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Color
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Precio
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Propietario
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {units.map((unit) => (
                <tr key={unit.id} className="border-b border-line hover:bg-surface">
                  <td className="px-3 py-2 font-medium">
                    {unit.versionId ? (
                      <Link
                        href={`/catalogo/motos/${unit.id}`}
                        className="text-accent hover:underline"
                      >
                        {unit.description}
                      </Link>
                    ) : (
                      unit.description
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-label">{unit.identifier}</td>
                  <td className="px-3 py-2">{unit.color}</td>
                  <td className="px-3 py-2">
                    {unit.price === null ? '—' : formatMoney(unit.price)}
                  </td>
                  <td className="px-3 py-2">{unit.ownerName ?? '—'}</td>
                  <td className="px-3 py-2">
                    <StatusBadge {...unitStatus(unit.status)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
