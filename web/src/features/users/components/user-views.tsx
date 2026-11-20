import { ActionForm } from '@/components/ui/action-form';
import { CHOICE } from '@/components/ui/control';
import { EmptyState } from '@/components/ui/empty-state';
import { PasswordField } from '@/components/ui/password-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { ALL_ROLES, isRole, ROLE_LABELS } from '@/lib/auth/roles';
import { formatDateTime } from '@/lib/format';
import { changeRolesAction, deactivateUserAction, resetPasswordAction } from '../actions';
import type { User } from '../types';

export function RoleCheckboxes({ selected }: { selected: string[] }) {
  return (
    <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
      <legend className="mb-1 text-label font-medium">Roles</legend>
      {ALL_ROLES.map((role) => (
        <label key={role} className={CHOICE}>
          <input
            type="checkbox"
            name="roles"
            value={role}
            defaultChecked={selected.includes(role)}
            className="size-4"
          />
          {ROLE_LABELS[role]}
        </label>
      ))}
    </fieldset>
  );
}

export function UserList({ users, currentUserId }: { users: User[]; currentUserId: string }) {
  if (users.length === 0) {
    return (
      <EmptyState title="No hay usuarios" description="Crea el primer usuario del personal." />
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {users.map((user) => (
        <li key={user.id} className="rounded-sm border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{user.fullName}</p>
              <p className="text-muted">
                {user.email} ·{' '}
                {user.roles.map((role) => (isRole(role) ? ROLE_LABELS[role] : role)).join(', ')}
              </p>
              <p className="text-caption text-muted">
                {user.lastLoginAt
                  ? `Último ingreso: ${formatDateTime(user.lastLoginAt)}`
                  : 'Nunca ingresó'}
              </p>
            </div>
            <StatusBadge
              label={user.isActive ? 'Activo' : 'Desactivado'}
              tone={user.isActive ? 'done' : 'cancelled'}
            />
          </div>
          {user.isActive && user.id !== currentUserId && (
            <div className="mt-4 flex flex-col gap-4">
              <ActionForm
                action={changeRolesAction.bind(null, user.id)}
                submitLabel="Guardar roles"
                variant="secondary"
                successMessage="Roles actualizados."
              >
                <RoleCheckboxes selected={user.roles} />
              </ActionForm>
              <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-[1fr_auto] md:items-end">
                <ActionForm
                  action={resetPasswordAction.bind(null, user.id)}
                  submitLabel="Restablecer contraseña"
                  variant="secondary"
                  successMessage="Contraseña restablecida. Entrégasela para que la cambie en Mi cuenta."
                  className="max-w-sm"
                >
                  <PasswordField
                    label={`Contraseña nueva para ${user.fullName}`}
                    name="newPassword"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    hint="Al menos 8 caracteres."
                  />
                </ActionForm>
                <ActionForm
                  action={deactivateUserAction.bind(null, user.id)}
                  submitLabel="Desactivar"
                  variant="danger"
                  confirmation={{
                    title: `¿Desactivar a ${user.fullName}?`,
                    description:
                      'No podrá volver a ingresar y, si es técnico, deja de recibir órdenes. Desde esta pantalla no se puede reactivar.',
                  }}
                />
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
