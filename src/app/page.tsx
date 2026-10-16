import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';

const MODULES = [
  {
    href: '/clientes',
    title: 'Clientes',
    description: 'Registra clientes y consulta su historial en el taller.',
  },
];

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Panel" description="Resumen del taller y accesos rápidos." />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((module) => (
          <li key={module.href}>
            <Link
              href={module.href}
              className="block rounded-lg border border-line bg-surface p-5 hover:border-brand"
            >
              <p className="font-semibold">{module.title}</p>
              <p className="mt-1 text-sm text-muted">{module.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
