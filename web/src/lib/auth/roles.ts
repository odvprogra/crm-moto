export const ROLES = {
  admin: 'Admin',
  sales: 'Sales',
  receptionist: 'Receptionist',
  technician: 'Technician',
  manager: 'WorkshopManager',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES: readonly Role[] = Object.values(ROLES);

export const ROLE_LABELS: Record<Role, string> = {
  Admin: 'Administrador',
  Sales: 'Asesor comercial',
  Receptionist: 'Recepcionista',
  Technician: 'Técnico',
  WorkshopManager: 'Jefe de taller',
};

export function isRole(value: string): value is Role {
  return (ALL_ROLES as readonly string[]).includes(value);
}

export function hasAnyRole(userRoles: readonly Role[], allowed: readonly Role[]): boolean {
  return userRoles.some((role) => allowed.includes(role));
}

export const PERMISSIONS = {
  sales: [ROLES.admin, ROLES.sales],
  salesAdmin: [ROLES.admin],
  customers: [ROLES.admin, ROLES.sales, ROLES.receptionist],
  prospects: [ROLES.admin, ROLES.sales],
  catalog: ALL_ROLES,
  catalogAdmin: [ROLES.admin],
  externalMotorcycles: [ROLES.admin, ROLES.receptionist],
  workshop: [ROLES.admin, ROLES.receptionist, ROLES.technician, ROLES.manager],
  workshopFrontDesk: [ROLES.admin, ROLES.receptionist],
  workshopTechnical: [ROLES.admin, ROLES.technician, ROLES.manager],
  workshopSupervisor: [ROLES.admin, ROLES.manager],
  parts: [ROLES.admin, ROLES.technician, ROLES.manager],
  partsAdmin: [ROLES.admin],
  partsReplenish: [ROLES.admin, ROLES.manager],
  users: [ROLES.admin],
} satisfies Record<string, readonly Role[]>;
