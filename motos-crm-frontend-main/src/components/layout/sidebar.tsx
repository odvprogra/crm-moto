'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { NavLinks } from './nav-links';
import { SIDEBAR_COOKIE, type NavModule } from './navigation';
import { RailAccount, type RailAccountProps } from './rail-account';

const ONE_YEAR = 60 * 60 * 24 * 365;

type SidebarProps = RailAccountProps & {
  modules: NavModule[];
  initialCollapsed: boolean;
  badges?: Record<string, ReactNode>;
};

export function Sidebar({ modules, initialCollapsed, badges, ...account }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [revealing, setRevealing] = useState(false);
  const reveal = revealing ? 'animate-fade-in' : '';

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    setRevealing(!next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 'collapsed' : 'expanded'}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }

  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-180 ease-in-out md:flex ${
        collapsed ? 'w-13' : 'w-60'
      }`}
    >
      <div className="flex items-center gap-2 px-2 pt-3 pb-2">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
          title={collapsed ? 'Expandir menú' : 'Contraer menú'}
          className="grid size-9 shrink-0 place-items-center rounded-sm text-ink hover:bg-line"
        >
          <Icon name="menu" />
        </button>
        {collapsed ? null : (
          <Link
            href="/"
            className={`min-w-0 truncate rounded-sm text-heading font-semibold ${reveal}`}
          >
            MotoFlow
          </Link>
        )}
      </div>
      <div className={`flex min-h-0 flex-1 flex-col ${reveal}`}>
        <nav
          aria-label="Módulos"
          className={`min-h-0 flex-1 px-2 py-2 ${collapsed ? '' : 'overflow-y-auto'}`}
        >
          <NavLinks modules={modules} collapsed={collapsed} badges={badges} />
        </nav>
        <RailAccount {...account} collapsed={collapsed} />
      </div>
    </aside>
  );
}
