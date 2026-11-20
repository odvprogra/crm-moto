'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { groupModules, isActivePath, type NavModule } from './navigation';

type NavLinksProps = {
  modules: NavModule[];
  collapsed?: boolean;
  badges?: Record<string, ReactNode>;
  onNavigate?: () => void;
};

export const RAIL_ENTRY =
  'group/entry relative flex min-h-8 w-full items-center gap-2.5 rounded-sm text-body pointer-coarse:min-h-10';

export const RAIL_TOOLTIP =
  'pointer-events-none absolute left-full z-20 ml-2 rounded-sm border border-line bg-canvas px-2 py-1 text-caption font-medium whitespace-nowrap text-ink opacity-0 group-hover/entry:opacity-100 group-focus-visible/entry:opacity-100';

export function NavLinks({ modules, collapsed = false, badges, onNavigate }: NavLinksProps) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-4">
      {groupModules(modules).map(({ group, modules: items }, index) => (
        <section key={group} aria-label={group}>
          {collapsed ? (
            index > 0 && <hr className="mb-4 border-line" />
          ) : (
            <h2 className="mb-1 truncate px-2.5 text-overline font-semibold tracking-wide text-muted uppercase">
              {group}
            </h2>
          )}
          <ul className="flex flex-col gap-0.5">
            {items.map((module) => {
              const active = isActivePath(pathname, module.href);
              return (
                <li key={module.href}>
                  <Link
                    href={module.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={`${RAIL_ENTRY} ${collapsed ? 'justify-center' : 'px-2.5'} ${
                      active
                        ? 'bg-accent-subtle font-semibold text-accent'
                        : 'text-ink hover:bg-line'
                    }`}
                  >
                    <Icon name={module.icon} />
                    <span className={collapsed ? RAIL_TOOLTIP : 'min-w-0 truncate'}>
                      {module.label}
                    </span>
                    {badges?.[module.href] && (
                      <span className={collapsed ? 'absolute -top-1 -right-1' : 'ml-auto'}>
                        {badges[module.href]}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
