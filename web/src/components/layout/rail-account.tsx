import { Icon } from '@/components/ui/icon';
import { RAIL_ENTRY, RAIL_TOOLTIP } from './nav-links';

export type RailAccountProps = {
  userName: string;
  roleLabel: string;
  logoutAction: () => Promise<void>;
};

export function RailAccount({
  userName,
  roleLabel,
  logoutAction,
  collapsed = false,
}: RailAccountProps & { collapsed?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-t border-line p-2">
      {collapsed ? null : (
        <div className="min-w-0 px-2.5 py-1">
          <p className="truncate font-medium">{userName}</p>
          <p className="truncate text-caption text-muted">{roleLabel}</p>
        </div>
      )}
      <form action={logoutAction}>
        <button
          type="submit"
          className={`${RAIL_ENTRY} text-ink hover:bg-line ${collapsed ? 'justify-center' : 'px-2.5'}`}
        >
          <Icon name="logout" />
          <span className={collapsed ? RAIL_TOOLTIP : 'min-w-0 truncate'}>Salir</span>
        </button>
      </form>
    </div>
  );
}
