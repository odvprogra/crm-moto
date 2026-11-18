'use client';

import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { CHOICE } from '@/components/ui/control';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import { ALL_ROLES, ROLE_LABELS } from '@/lib/auth/roles';
import type { UserFormState } from '../types';

export function UserForm({
  action,
}: {
  action: (state: UserFormState, formData: FormData) => Promise<UserFormState>;
}) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <TextField
        label="Nombre completo"
        name="fullName"
        required
        maxLength={120}
        error={errors.fullName}
      />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        required
        error={errors.email}
      />
      <PasswordField
        label="Contraseña inicial"
        name="password"
        required
        minLength={8}
        autoComplete="new-password"
        error={errors.password}
      />
      <fieldset
        className="flex flex-wrap gap-x-4 gap-y-2"
        aria-describedby={errors.roles ? 'roles-error' : undefined}
      >
        <legend className="mb-1 text-label font-medium">Roles</legend>
        {ALL_ROLES.map((role) => (
          <label key={role} className={CHOICE}>
            <input type="checkbox" name="roles" value={role} className="size-4" />
            {ROLE_LABELS[role]}
          </label>
        ))}
        {errors.roles && (
          <p id="roles-error" className="w-full text-caption text-danger">
            {errors.roles}
          </p>
        )}
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Crear usuario'}
        </Button>
        <ButtonLink href="/administracion" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
