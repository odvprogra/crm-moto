'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type SectionNavProps = {
  label: string;
  items: { href: string; label: string; active?: boolean }[];
};

export function SectionNav({ label, items }: SectionNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((item) => {
        const active = item.active ?? pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px flex min-h-9 items-center border-b-2 px-3 whitespace-nowrap pointer-coarse:min-h-10 ${
              active
                ? 'border-accent font-semibold text-ink'
                : 'border-transparent font-medium text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
