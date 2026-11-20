import type { IconName } from '@/components/ui/icon';
import { ALL_ROLES, PERMISSIONS, type Role } from '@/lib/auth/roles';

export type ModuleLink = {
  href: string;
  label: string;
  icon: IconName;
  group: string;
  roles: readonly Role[];
};

export type NavModule = Pick<ModuleLink, 'href' | 'label' | 'icon' | 'group'>;

export const SIDEBAR_COOKIE = 'motoflow-sidebar';

export const MODULES: ModuleLink[] = [
  { href: '/', label: 'Resumen', icon: 'summary', group: 'General', roles: ALL_ROLES },
  {
    href: '/ventas',
    label: 'Ventas',
    icon: 'sales',
    group: 'Comercial',
    roles: PERMISSIONS.sales,
  },
  {
    href: '/clientes',
    label: 'Clientes',
    icon: 'customers',
    group: 'Comercial',
    roles: PERMISSIONS.customers,
  },
  {
    href: '/catalogo',
    label: 'Catálogo',
    icon: 'catalog',
    group: 'Comercial',
    roles: PERMISSIONS.catalog,
  },
  {
    href: '/taller',
    label: 'Taller',
    icon: 'workshop',
    group: 'Postventa',
    roles: PERMISSIONS.workshop,
  },
  {
    href: '/repuestos',
    label: 'Repuestos',
    icon: 'parts',
    group: 'Postventa',
    roles: PERMISSIONS.parts,
  },
  {
    href: '/notificaciones',
    label: 'Avisos',
    icon: 'notifications',
    group: 'Sistema',
    roles: ALL_ROLES,
  },
  {
    href: '/administracion',
    label: 'Usuarios',
    icon: 'users',
    group: 'Sistema',
    roles: PERMISSIONS.users,
  },
  { href: '/cuenta', label: 'Mi cuenta', icon: 'account', group: 'Sistema', roles: ALL_ROLES },
];

export function modulesFor(roles: readonly Role[]): ModuleLink[] {
  return MODULES.filter((entry) => entry.roles.some((role) => roles.includes(role)));
}

export function navModulesFor(roles: readonly Role[]): NavModule[] {
  return modulesFor(roles).map(({ href, label, icon, group }) => ({ href, label, icon, group }));
}

export function groupModules(modules: NavModule[]): { group: string; modules: NavModule[] }[] {
  const groups: { group: string; modules: NavModule[] }[] = [];
  for (const entry of modules) {
    const current = groups.find((existing) => existing.group === entry.group);
    if (current) {
      current.modules.push(entry);
    } else {
      groups.push({ group: entry.group, modules: [entry] });
    }
  }
  return groups;
}

export function isActivePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
