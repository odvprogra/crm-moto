# Ejemplo de referencia: feature customers

Código verificado con `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en verde. Es la
forma canónica de cada pieza; al crear una feature nueva se copia la estructura y se cambian nombres,
campos y textos. Si cambias la feature `customers`, actualiza este archivo en el mismo pull request.

## Tipos

`src/features/customers/types.ts`

```ts
export type Customer = {
  id: string;
  type: 'prospect' | 'customer';
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = {
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
};

export type CustomerKind = 'customer' | 'prospect';

export type CustomerFormValues = Partial<CustomerInput> & { kind?: CustomerKind };

export type CustomerFormState = {
  message?: string;
  fieldErrors?: Partial<Record<keyof CustomerInput, string>>;
  values?: CustomerFormValues;
};

type UnitSnapshot = {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
};

export type QuotationSummary = {
  id: string;
  number: string;
  motorcycleDescription: string;
  total: number;
  status: string;
  validUntil: string;
  createdAt: string;
};

export type ReservationSummary = {
  id: string;
  unit: UnitSnapshot;
  status: string;
  requestedAt: string;
  expiresAt: string | null;
};

export type SaleSummary = {
  id: string;
  number: string;
  unit: UnitSnapshot;
  total: number;
  status: string;
  confirmedAt: string;
};

export type CustomerHistory = {
  customer: Customer;
  quotations: QuotationSummary[];
  reservations: ReservationSummary[];
  sales: SaleSummary[];
};

export type OwnedMotorcycle = {
  id: string;
  identifier: string;
  description: string;
  color: string;
  origin: string;
  status: string;
};
```

## Lecturas y escrituras contra la API

`src/features/customers/api.ts`

```ts
import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { Customer, CustomerHistory, CustomerInput, OwnedMotorcycle } from './types';

export const CUSTOMERS_PAGE_SIZE = 20;

export function listCustomers({
  page,
  search,
  type,
}: {
  page: number;
  search?: string;
  type?: string;
}) {
  return apiFetch<Page<Customer>>(
    `/api/v1/customers${query({ page, size: CUSTOMERS_PAGE_SIZE, search, type })}`,
  );
}

export function getCustomer(id: string) {
  return apiFetchOrNull<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`);
}

export function getCustomerHistory(id: string) {
  return apiFetchOrNull<CustomerHistory>(`/api/v1/customers/${encodeURIComponent(id)}/history`);
}

export async function listOwnedMotorcycles(customerId: string) {
  const page = await apiFetch<Page<OwnedMotorcycle>>(
    `/api/v1/motorcycles${query({ ownerId: customerId, size: 50 })}`,
  );
  return page.items;
}

export function createCustomer(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers', { method: 'POST', body: JSON.stringify(input) });
}

export function createProspect(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers/prospects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateCustomerContact(id: string, input: CustomerInput) {
  return apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function convertProspect(id: string, documentId: string) {
  return apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}/convert`, {
    method: 'POST',
    body: JSON.stringify({ documentId }),
  });
}
```

## Server Actions

`src/features/customers/actions.ts`

```ts
'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { convertProspect, createCustomer, createProspect, updateCustomerContact } from './api';
import type { Customer, CustomerFormState, CustomerInput, CustomerKind } from './types';

function readInput(formData: FormData): CustomerInput {
  return {
    fullName: text(formData, 'fullName'),
    documentId: text(formData, 'documentId') || null,
    phone: text(formData, 'phone'),
    email: text(formData, 'email') || null,
    interest: text(formData, 'interest') || null,
  };
}

function failure(error: unknown, values: CustomerFormState['values']): CustomerFormState {
  if (!isApiError(error)) {
    throw error;
  }
  const fieldErrors = fieldErrorsOf(error.problem);
  if (error.code === 'customer.document_taken' || error.code === 'customer.invalid_document') {
    fieldErrors.documentId = error.problem.detail;
  }
  if (error.code === 'customer.invalid_phone') {
    fieldErrors.phone = error.problem.detail;
  }
  if (error.code === 'customer.invalid_email') {
    fieldErrors.email = error.problem.detail;
  }
  return { message: error.problem.detail, fieldErrors, values };
}

export async function createCustomerAction(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);
  const kind: CustomerKind = formData.get('kind') === 'prospect' ? 'prospect' : 'customer';
  let customer: Customer;

  try {
    customer = kind === 'prospect' ? await createProspect(input) : await createCustomer(input);
  } catch (error) {
    return failure(error, { ...input, kind });
  }

  redirect(`/clientes/${customer.id}`);
}

export async function updateCustomerAction(
  customerId: string,
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);

  try {
    await updateCustomerContact(customerId, input);
  } catch (error) {
    return failure(error, input);
  }

  redirect(`/clientes/${customerId}`);
}

export async function convertProspectAction(
  customerId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => convertProspect(customerId, text(formData, 'documentId')));
}
```

## Formulario

`src/features/customers/components/customer-form.tsx`

```tsx
'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { CustomerFormState, CustomerFormValues, CustomerKind } from '../types';

type CustomerFormProps = {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  allowProspects?: boolean;
  initialValues?: CustomerFormValues;
  mode?: 'create' | 'edit';
  cancelHref?: string;
};

const KIND_OPTIONS = [
  { value: 'customer', label: 'Cliente (con CI o NIT)' },
  { value: 'prospect', label: 'Prospecto (solo contacto e interés)' },
];

export function CustomerForm({
  action,
  allowProspects = false,
  initialValues,
  mode = 'create',
  cancelHref = '/clientes',
}: CustomerFormProps) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? initialValues ?? {};
  const [kind, setKind] = useState<CustomerKind>(values.kind ?? 'customer');

  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      {mode === 'create' && allowProspects && (
        <SelectField
          label="Tipo de registro"
          name="kind"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(event) => setKind(event.target.value === 'prospect' ? 'prospect' : 'customer')}
        />
      )}
      <TextField
        label="Nombre completo"
        name="fullName"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={values.fullName}
        error={errors.fullName}
      />
      {mode === 'create' && kind === 'customer' && (
        <TextField
          label="Documento (CI o NIT)"
          name="documentId"
          required
          minLength={5}
          maxLength={20}
          defaultValue={values.documentId ?? undefined}
          error={errors.documentId}
        />
      )}
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        hint="Solo números, entre 7 y 15 dígitos."
        defaultValue={values.phone}
        error={errors.phone}
      />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        autoComplete="email"
        hint="Opcional. Se usa para enviar cotizaciones y avisos del taller."
        defaultValue={values.email ?? undefined}
        error={errors.email}
      />
      <TextField
        label="Interés"
        name="interest"
        maxLength={300}
        hint="Opcional. Modelo de interés o notas del asesor."
        defaultValue={values.interest ?? undefined}
        error={errors.interest}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : mode === 'create' ? 'Guardar cliente' : 'Guardar cambios'}
        </Button>
        <ButtonLink href={cancelHref} variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
```

## Test del formulario

`src/features/customers/components/customer-form.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CustomerFormState } from '../types';
import { CustomerForm } from './customer-form';

type Action = (state: CustomerFormState, data: FormData) => Promise<CustomerFormState>;

describe('CustomerForm', () => {
  it('sends the typed values to the action', async () => {
    const action = vi.fn<Action>(async () => ({}));
    render(<CustomerForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Rojas');
    await userEvent.type(screen.getByLabelText('Documento (CI o NIT)'), '7654321');
    await userEvent.type(screen.getByLabelText('Teléfono'), '76543210');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }));

    expect(action).toHaveBeenCalledOnce();
    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      fullName: 'Ana Rojas',
      documentId: '7654321',
      phone: '76543210',
    });
  });

  it('hides the document field when registering a prospect', async () => {
    const action = vi.fn<Action>(async () => ({}));
    render(<CustomerForm action={action} allowProspects />);

    await userEvent.selectOptions(screen.getByLabelText('Tipo de registro'), 'prospect');

    expect(screen.queryByLabelText('Documento (CI o NIT)')).not.toBeInTheDocument();
  });

  it('shows the backend errors next to each field and keeps the values', async () => {
    const action = vi.fn<Action>(async () => ({
      message: 'Datos inválidos',
      fieldErrors: { phone: 'El teléfono debe tener entre 7 y 15 dígitos' },
      values: { fullName: 'Ana Rojas', documentId: '7654321', phone: '12' },
    }));
    render(<CustomerForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Rojas');
    await userEvent.type(screen.getByLabelText('Documento (CI o NIT)'), '7654321');
    await userEvent.type(screen.getByLabelText('Teléfono'), '1234567');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Datos inválidos');
    const phone = screen.getByLabelText('Teléfono');
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveAccessibleDescription('El teléfono debe tener entre 7 y 15 dígitos');
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Rojas');
  });
});
```

## Tabla

`src/features/customers/components/customer-table.tsx`

```tsx
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { customerType } from '@/lib/labels';
import type { Customer } from '../types';

type CustomerTableProps = {
  customers: Customer[];
  search?: string;
};

export function CustomerTable({ customers, search }: CustomerTableProps) {
  if (customers.length === 0) {
    return search ? (
      <EmptyState
        title="Sin resultados"
        description={`No encontramos clientes que coincidan con "${search}". Prueba con otro nombre, documento o teléfono.`}
      />
    ) : (
      <EmptyState
        title="Todavía no hay clientes"
        description="Registra al primer cliente o prospecto para empezar a cotizar motos."
        action={<ButtonLink href="/clientes/nuevo">Registrar cliente</ButtonLink>}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Nombre
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Tipo
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Documento
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Teléfono
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id} className="border-b border-line hover:bg-surface">
              <td className="px-3 py-2">
                <Link
                  href={`/clientes/${customer.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  {customer.fullName}
                </Link>
              </td>
              <td className="px-3 py-2">
                <StatusBadge {...customerType(customer.type)} />
              </td>
              <td className="px-3 py-2">{customer.documentId ?? 'Sin documento'}</td>
              <td className="px-3 py-2">{customer.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

## Test de la tabla

`src/features/customers/components/customer-table.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Customer } from '../types';
import { CustomerTable } from './customer-table';

const juan: Customer = {
  id: 'c1',
  type: 'customer',
  fullName: 'Juan Pérez',
  documentId: '1234567',
  phone: '70012345',
  email: null,
  interest: null,
  createdAt: '2026-10-16T12:00:00Z',
  updatedAt: '2026-10-16T12:00:00Z',
};

describe('CustomerTable', () => {
  it('links each customer to its detail page and shows its type', () => {
    render(
      <CustomerTable
        customers={[juan, { ...juan, id: 'c2', type: 'prospect', documentId: null }]}
      />,
    );

    expect(screen.getAllByRole('link', { name: 'Juan Pérez' })[0]).toHaveAttribute(
      'href',
      '/clientes/c1',
    );
    expect(screen.getByRole('cell', { name: '1234567' })).toBeInTheDocument();
    expect(screen.getByText('Prospecto')).toBeInTheDocument();
    expect(screen.getByText('Sin documento')).toBeInTheDocument();
  });

  it('invites to register the first customer when there are none', () => {
    render(<CustomerTable customers={[]} />);

    expect(screen.getByText('Todavía no hay clientes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar cliente' })).toHaveAttribute(
      'href',
      '/clientes/nuevo',
    );
  });

  it('explains that the search had no results', () => {
    render(<CustomerTable customers={[]} search="zzz" />);

    expect(screen.getByText('Sin resultados')).toBeInTheDocument();
    expect(screen.getByText(/"zzz"/)).toBeInTheDocument();
  });
});
```

## Lista

`src/app/clientes/page.tsx`

```tsx
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listCustomers } from '@/features/customers/api';
import { CustomerSearch } from '@/features/customers/components/customer-search';
import { CustomerTable } from '@/features/customers/components/customer-table';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';

export const metadata: Metadata = { title: 'Clientes' };

export default async function CustomersPage({ searchParams }: PageProps<'/clientes'>) {
  await requireSession(PERMISSIONS.customers);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const type = single(params.type) || undefined;
  const page = pageNumber(params.page);

  const customers = await listCustomers({ page, search, type });

  const hrefFor = (target: number) => {
    const query = new URLSearchParams({ page: String(target) });
    if (search) {
      query.set('search', search);
    }
    if (type) {
      query.set('type', type);
    }
    return `/clientes?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${customers.totalItems} clientes y prospectos registrados`}
        actions={<ButtonLink href="/clientes/nuevo">Nuevo cliente</ButtonLink>}
      />
      <CustomerSearch search={search} type={type} />
      <CustomerTable customers={customers.items} search={search} />
      <Pagination page={customers.page} totalPages={customers.totalPages} hrefFor={hrefFor} />
    </>
  );
}
```

## Detalle con una acción (`ActionForm`)

`src/app/clientes/[id]/page.tsx`

```tsx
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { TextField } from '@/components/ui/text-field';
import { convertProspectAction } from '@/features/customers/actions';
import { getCustomerHistory, listOwnedMotorcycles } from '@/features/customers/api';
import {
  CommercialHistory,
  CustomerDetails,
  OwnedMotorcycles,
} from '@/features/customers/components/customer-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function CustomerPage({ params }: PageProps<'/clientes/[id]'>) {
  const session = await requireSession(PERMISSIONS.customers);
  const { id } = await params;
  const [history, motorcycles] = await Promise.all([
    getCustomerHistory(id),
    listOwnedMotorcycles(id),
  ]);

  if (!history) {
    notFound();
  }

  const { customer } = history;
  const canSell = hasAnyRole(session.roles, PERMISSIONS.sales);

  return (
    <div className="flex flex-col gap-6">
      <title>{`${customer.fullName} · MotoFlow`}</title>
      <PageHeader
        title={customer.fullName}
        description={customer.type === 'prospect' ? 'Prospecto' : 'Cliente'}
        actions={
          <>
            {canSell && (
              <ButtonLink href={`/ventas/cotizaciones/nueva?cliente=${customer.id}`}>
                Cotizar moto
              </ButtonLink>
            )}
            <ButtonLink href={`/clientes/${customer.id}/editar`} variant="secondary">
              Editar
            </ButtonLink>
            <ButtonLink href="/clientes" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <CustomerDetails customer={customer} />
      {customer.type === 'prospect' && canSell && (
        <Section
          title="Convertir en cliente"
          description="Para confirmar una venta, el prospecto debe registrar su CI o NIT."
        >
          <ActionForm
            action={convertProspectAction.bind(null, customer.id)}
            submitLabel="Convertir en cliente"
            pendingLabel="Convirtiendo…"
            className="max-w-sm"
          >
            <TextField
              label="Documento (CI o NIT)"
              name="documentId"
              required
              minLength={5}
              maxLength={20}
            />
          </ActionForm>
        </Section>
      )}
      <OwnedMotorcycles motorcycles={motorcycles} />
      {canSell && <CommercialHistory history={history} />}
    </div>
  );
}
```

## Alta

`src/app/clientes/nuevo/page.tsx`

```tsx
import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createCustomerAction } from '@/features/customers/actions';
import { CustomerForm } from '@/features/customers/components/customer-form';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nuevo cliente' };

export default async function NewCustomerPage() {
  const session = await requireSession(PERMISSIONS.customers);

  return (
    <>
      <PageHeader
        title="Nuevo cliente"
        description="Un prospecto solo necesita contacto; para vender hace falta su CI o NIT."
      />
      <CustomerForm
        action={createCustomerAction}
        allowProspects={hasAnyRole(session.roles, PERMISSIONS.prospects)}
      />
    </>
  );
}
```

## Cargando

`src/app/clientes/loading.tsx`

```tsx
import { PageLoading } from '@/components/ui/page-state';

export default function CustomersLoading() {
  return <PageLoading label="Cargando clientes…" />;
}
```

## Error

`src/app/clientes/error.tsx`

```tsx
'use client';

import { PageError } from '@/components/ui/page-state';

export default function CustomersError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar los clientes. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
```

## Cliente HTTP

`src/lib/api/client.ts`

```ts
import 'server-only';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { ApiError, toProblemDetails } from './problem-details';

const API_URL = process.env.API_URL ?? 'http://localhost:8080';

type ApiFetchInit = RequestInit & { anonymous?: boolean };

export async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<T> {
  const { anonymous = false, ...request } = init;
  const session = anonymous ? null : await getSession();

  if (!anonymous && !session) {
    redirect('/login');
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...request,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
      ...request.headers,
    },
  });

  if (response.status === 401 && !anonymous) {
    redirect('/login?sesion=expirada');
  }

  if (!response.ok) {
    throw new ApiError(await toProblemDetails(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiFetchOrNull<T>(path: string): Promise<T | null> {
  try {
    return await apiFetch<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function query(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
```

## Acciones simples

`src/lib/actions.ts`

```ts
import 'server-only';
import { refresh } from 'next/cache';
import type { ActionState } from './action-state';
import { fieldErrorsOf, isApiError } from './api/problem-details';

export async function runAction(task: () => Promise<unknown>): Promise<ActionState> {
  try {
    await task();
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
  }

  refresh();
  return { ok: true };
}

export function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

export function optionalText(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

export function numberValue(formData: FormData, name: string): number {
  const raw = text(formData, name).replace(',', '.');
  return raw === '' ? Number.NaN : Number(raw);
}
```
