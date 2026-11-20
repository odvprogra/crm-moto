import { cookies } from 'next/headers';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { logoutAction } from '@/lib/auth/actions';
import { ROLE_LABELS } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';
import type { Session } from '@/lib/auth/token';
import { MobileNav } from './mobile-nav';
import { navModulesFor, SIDEBAR_COOKIE } from './navigation';
import { Sidebar } from './sidebar';

function railPropsFor(session: Session) {
  return {
    modules: navModulesFor(session.roles),
    userName: session.name,
    roleLabel: session.roles.map((role) => ROLE_LABELS[role]).join(' · '),
    logoutAction,
  };
}

type Badges = Record<string, ReactNode>;

async function MobileBar({ badges }: { badges?: Badges }) {
  const session = await getSession();
  if (!session) {
    return null;
  }

  return (
    <header className="sticky top-0 z-10 flex items-center gap-1 border-b border-line bg-surface px-1 py-1 md:hidden">
      <MobileNav {...railPropsFor(session)} badges={badges} />
      <Link href="/" className="rounded-sm text-heading font-semibold">
        MotoFlow
      </Link>
    </header>
  );
}

async function DesktopRail({ badges }: { badges?: Badges }) {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === 'collapsed';
  return <Sidebar {...railPropsFor(session)} initialCollapsed={collapsed} badges={badges} />;
}

export function AppShell({ children, badges }: { children: ReactNode; badges?: Badges }) {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <Suspense fallback={null}>
        <MobileBar badges={badges} />
      </Suspense>
      <Suspense fallback={null}>
        <DesktopRail badges={badges} />
      </Suspense>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
