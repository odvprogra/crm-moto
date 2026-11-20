import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '@/lib/auth/roles';
import { MobileNav } from './mobile-nav';
import { NavLinks } from './nav-links';
import { navModulesFor, SIDEBAR_COOKIE } from './navigation';
import { Sidebar } from './sidebar';

const pathname = vi.hoisted(() => ({ current: '/' }));

const account = {
  userName: 'Ana Rojas',
  roleLabel: 'Asesor comercial',
  logoutAction: async () => {},
};

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

beforeEach(() => {
  pathname.current = '/';
  document.cookie = `${SIDEBAR_COOKIE}=; max-age=0; path=/`;
});

describe('navModulesFor', () => {
  it('shows only the modules the role can use', () => {
    const labels = navModulesFor([ROLES.technician]).map((module) => module.label);

    expect(labels).toEqual(['Resumen', 'Catálogo', 'Taller', 'Repuestos', 'Avisos', 'Mi cuenta']);
  });
});

describe('NavLinks', () => {
  it('groups the modules and marks the current section, including nested routes', () => {
    pathname.current = '/catalogo/modelos/42';

    render(<NavLinks modules={navModulesFor([ROLES.admin])} />);

    const commercial = screen.getByRole('region', { name: 'Comercial' });
    expect(
      within(commercial)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Ventas', 'Clientes', 'Catálogo']);
    expect(screen.getByRole('link', { name: 'Catálogo' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the accessible name of each link when collapsed', () => {
    render(<NavLinks modules={navModulesFor([ROLES.admin])} collapsed />);

    expect(screen.getByRole('link', { name: 'Taller' })).toHaveAttribute('href', '/taller');
    expect(screen.queryByRole('heading', { name: 'Postventa' })).not.toBeInTheDocument();
  });
});

describe('NavLinks badges', () => {
  it('shows the badge of a module inside its link', () => {
    render(
      <NavLinks
        modules={navModulesFor([ROLES.admin])}
        badges={{ '/notificaciones': <span>3 avisos sin leer</span> }}
      />,
    );

    expect(screen.getByRole('link', { name: /Avisos/ })).toHaveTextContent('3 avisos sin leer');
    expect(screen.getByRole('link', { name: 'Taller' })).not.toHaveTextContent('avisos');
  });
});

describe('Sidebar', () => {
  it('collapses and expands, remembering the choice in a cookie', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar modules={navModulesFor([ROLES.admin])} initialCollapsed={false} {...account} />,
    );

    expect(screen.getByText('Ana Rojas')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Contraer menú' }));

    const expand = screen.getByRole('button', { name: 'Expandir menú' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Ana Rojas')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeInTheDocument();
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE}=collapsed`);

    await user.click(expand);

    expect(screen.getByRole('button', { name: 'Contraer menú' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE}=expanded`);
  });
});

describe('MobileNav', () => {
  it('opens the drawer with the user and closes it after choosing a module', async () => {
    const user = userEvent.setup();
    render(<MobileNav modules={navModulesFor([ROLES.sales])} {...account} />);

    await user.click(screen.getByRole('button', { name: 'Abrir menú' }));

    const drawer = screen.getByRole('dialog', { name: 'Menú de módulos' });
    expect(within(drawer).getByText('Ana Rojas')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Salir' })).toBeInTheDocument();

    await user.click(within(drawer).getByRole('link', { name: 'Ventas' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
