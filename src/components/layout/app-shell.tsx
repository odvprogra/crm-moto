import Link from 'next/link';
import type { ReactNode } from 'react';

const NAVIGATION = [
  { href: '/', label: 'Panel' },
  { href: '/clientes', label: 'Clientes' },
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line bg-surface md:w-56 md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 md:block">
          <Link href="/" className="text-lg font-bold text-brand">
            MotoCRM
          </Link>
          <nav aria-label="Principal" className="flex gap-1 md:mt-6 md:flex-col">
            {NAVIGATION.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-brand-soft hover:text-brand-strong"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
