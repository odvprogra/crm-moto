'use client';

import { useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { NavLinks } from './nav-links';
import type { NavModule } from './navigation';
import { RailAccount, type RailAccountProps } from './rail-account';

type MobileNavProps = RailAccountProps & {
  modules: NavModule[];
  badges?: Record<string, ReactNode>;
};

const ICON_BUTTON = 'grid size-10 shrink-0 place-items-center rounded-sm text-ink hover:bg-line';

export function MobileNav({ modules, badges, ...account }: MobileNavProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function open() {
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label="Abrir menú"
        className={ICON_BUTTON}
      >
        <Icon name="menu" />
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Menú de módulos"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            close();
          }
        }}
        className="m-0 h-full max-h-none w-72 max-w-full border-r border-line bg-surface text-ink opacity-0 transition-all transition-discrete duration-180 ease-out backdrop:bg-transparent backdrop:transition-all backdrop:transition-discrete backdrop:duration-180 open:opacity-100 open:backdrop:bg-scrim starting:open:opacity-0 starting:open:backdrop:bg-transparent"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-4">
            <p className="truncate text-heading font-semibold">MotoFlow</p>
            <button type="button" onClick={close} aria-label="Cerrar menú" className={ICON_BUTTON}>
              <Icon name="close" />
            </button>
          </div>
          <nav aria-label="Módulos" className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            <NavLinks modules={modules} badges={badges} onNavigate={close} />
          </nav>
          <RailAccount {...account} />
        </div>
      </dialog>
    </>
  );
}
