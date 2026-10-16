# Ejemplo de referencia: feature customers

Código verificado con `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en verde. Es la forma canónica de cada pieza; al crear una feature nueva se copia la estructura y se cambian nombres, campos y textos. Si cambias la feature `customers`, actualiza este archivo en el mismo pull request.

## Tipos

`src/features/customers/types.ts`

```ts
export type Customer = {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  email: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = Pick<Customer, 'fullName' | 'documentId' | 'phone' | 'email'>;

export type CustomerFormState = {
  message?: string;
  fieldErrors?: Partial<Record<keyof CustomerInput, string>>;
  values?: Partial<CustomerInput>;
};
```

## Lecturas y escrituras contra la API

`src/features/customers/api.ts`

```ts
import 'server-only';
import { apiFetch } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import { isApiError } from '@/lib/api/problem-details';
import type { Customer, CustomerInput } from './types';

export const CUSTOMERS_PAGE_SIZE = 20;

export function listCustomers({ page, search }: { page: number; search?: string }) {
  const params = new URLSearchParams({ page: String(page), size: String(CUSTOMERS_PAGE_SIZE) });
  if (search) {
    params.set('search', search);
  }
  return apiFetch<Page<Customer>>(`/api/v1/customers?${params}`);
}

export async function getCustomer(id: string): Promise<Customer | null> {
  try {
    return await apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`);
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function createCustomer(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
```

## Server Action

`src/features/customers/actions.ts`

```ts
'use server';

import { redirect } from 'next/navigation';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { createCustomer } from './api';
import type { Customer, CustomerFormState, CustomerInput } from './types';

function readInput(formData: FormData): CustomerInput {
  const text = (name: string) => String(formData.get(name) ?? '').trim();
  return {
    fullName: text('fullName'),
    documentId: text('documentId'),
    phone: text('phone'),
    email: text('email') || null,
  };
}

export async function createCustomerAction(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);
  let customer: Customer;

  try {
    customer = await createCustomer(input);
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    const fieldErrors = fieldErrorsOf(error.problem);
    if (error.code === 'customer.document_taken') {
      fieldErrors.documentId = error.problem.detail;
    }
    return { message: error.problem.detail, fieldErrors, values: input };
  }

  redirect(`/clientes/${customer.id}`);
}
```

## Tabla con estado vacío

`src/features/customers/components/customer-table.tsx`

```tsx
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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
        description="Registra al primer cliente para empezar a cargar sus motos y mantenimientos."
        action={<ButtonLink href="/clientes/nuevo">Registrar cliente</ButtonLink>}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Nombre
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Documento
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Teléfono
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id} className="border-b border-line last:border-b-0">
              <td className="px-4 py-3">
                <Link
                  href={`/clientes/${customer.id}`}
                  className="font-medium text-brand hover:underline"
                >
                  {customer.fullName}
                </Link>
              </td>
              <td className="px-4 py-3">{customer.documentId}</td>
              <td className="px-4 py-3">{customer.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

## Búsqueda

`src/features/customers/components/customer-search.tsx`

```tsx
import Form from 'next/form';
import { Button } from '@/components/ui/button';

export function CustomerSearch({ search }: { search?: string }) {
  return (
    <Form action="/clientes" className="mb-4 flex gap-2" role="search">
      <label htmlFor="customer-search" className="sr-only">
        Buscar clientes
      </label>
      <input
        id="customer-search"
        name="search"
        type="search"
        defaultValue={search}
        placeholder="Buscar por nombre, documento o teléfono"
        className="min-h-10 flex-1 rounded-md border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand"
      />
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
    </Form>
  );
}
```

## Formulario

`src/features/customers/components/customer-form.tsx`

```tsx
'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import type { CustomerFormState } from '../types';

type CustomerFormProps = {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
};

export function CustomerForm({ action }: CustomerFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  return (
    <form
      action={formAction}
      className="flex max-w-xl flex-col gap-4 rounded-lg border border-line bg-surface p-6"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <TextField
        label="Nombre completo"
        name="fullName"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={values.fullName}
        error={errors.fullName}
      />
      <TextField
        label="Documento (CI o NIT)"
        name="documentId"
        required
        minLength={5}
        maxLength={20}
        defaultValue={values.documentId}
        error={errors.documentId}
      />
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        defaultValue={values.phone}
        error={errors.phone}
      />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        autoComplete="email"
        hint="Opcional. Se usa para enviar recordatorios de mantenimiento."
        defaultValue={values.email ?? undefined}
        error={errors.email}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar cliente'}
        </Button>
        <ButtonLink href="/clientes" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
```

## Detalle

`src/features/customers/components/customer-details.tsx`

```tsx
import { formatDate } from '@/lib/format';
import type { Customer } from '../types';

export function CustomerDetails({ customer }: { customer: Customer }) {
  const rows = [
    { label: 'Documento', value: customer.documentId },
    { label: 'Teléfono', value: customer.phone },
    { label: 'Correo', value: customer.email ?? 'Sin correo' },
    { label: 'Registrado', value: formatDate(customer.createdAt) },
  ];

  return (
    <dl className="grid max-w-xl gap-4 rounded-lg border border-line bg-surface p-6 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="text-sm text-muted">{row.label}</dt>
          <dd className="font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
```

## Página de lista

`src/app/clientes/page.tsx`

```tsx
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listCustomers } from '@/features/customers/api';
import { CustomerSearch } from '@/features/customers/components/customer-search';
import { CustomerTable } from '@/features/customers/components/customer-table';

export const metadata: Metadata = { title: 'Clientes' };

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CustomersPage({ searchParams }: PageProps<'/clientes'>) {
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const page = Math.max(0, Number(single(params.page)) || 0);

  const customers = await listCustomers({ page, search });

  const hrefFor = (target: number) => {
    const query = new URLSearchParams({ page: String(target) });
    if (search) {
      query.set('search', search);
    }
    return `/clientes?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${customers.totalItems} clientes registrados`}
        actions={<ButtonLink href="/clientes/nuevo">Nuevo cliente</ButtonLink>}
      />
      <CustomerSearch search={search} />
      <CustomerTable customers={customers.items} search={search} />
      <Pagination page={customers.page} totalPages={customers.totalPages} hrefFor={hrefFor} />
    </>
  );
}
```

## Estado cargando

`src/app/clientes/loading.tsx`

```tsx
import { Skeleton } from '@/components/ui/skeleton';

export default function CustomersLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Cargando clientes…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
```

## Estado error

`src/app/clientes/error.tsx`

```tsx
'use client';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function CustomersError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Alert>No pudimos cargar los clientes. Revisa tu conexión e inténtalo de nuevo.</Alert>
      <div>
        <Button onClick={() => retry()}>Reintentar</Button>
      </div>
    </div>
  );
}
```

## Página de creación

`src/app/clientes/nuevo/page.tsx`

```tsx
import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createCustomerAction } from '@/features/customers/actions';
import { CustomerForm } from '@/features/customers/components/customer-form';

export const metadata: Metadata = { title: 'Nuevo cliente' };

export default function NewCustomerPage() {
  return (
    <>
      <PageHeader title="Nuevo cliente" description="Los campos marcados son obligatorios." />
      <CustomerForm action={createCustomerAction} />
    </>
  );
}
```

## Página de detalle

`src/app/clientes/[id]/page.tsx`

```tsx
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getCustomer } from '@/features/customers/api';
import { CustomerDetails } from '@/features/customers/components/customer-details';

export default async function CustomerPage({ params }: PageProps<'/clientes/[id]'>) {
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  return (
    <>
      <title>{`${customer.fullName} · MotoCRM`}</title>
      <PageHeader
        title={customer.fullName}
        description="Datos del cliente"
        actions={
          <ButtonLink href="/clientes" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <CustomerDetails customer={customer} />
    </>
  );
}
```

## Cliente de la API

`src/lib/api/client.ts`

```ts
import 'server-only';
import { ApiError, toProblemDetails } from './problem-details';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });

  if (!response.ok) {
    throw new ApiError(await toProblemDetails(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
```

## Problem Details

`src/lib/api/problem-details.ts`

```ts
export type FieldError = { field: string; message: string };

export type ProblemDetails = {
  status: number;
  title: string;
  detail: string;
  code: string;
  errors?: FieldError[];
};

export class ApiError extends Error {
  constructor(readonly problem: ProblemDetails) {
    super(problem.detail);
    this.name = 'ApiError';
  }

  get status() {
    return this.problem.status;
  }

  get code() {
    return this.problem.code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function fieldErrorsOf(problem: ProblemDetails): Record<string, string> {
  return Object.fromEntries((problem.errors ?? []).map(({ field, message }) => [field, message]));
}

export async function toProblemDetails(response: Response): Promise<ProblemDetails> {
  try {
    return (await response.json()) as ProblemDetails;
  } catch {
    return {
      status: response.status,
      title: response.statusText,
      detail: 'El servidor respondió con un error inesperado',
      code: 'unknown_error',
    };
  }
}
```

## Campo de texto accesible

`src/components/ui/text-field.tsx`

```tsx
import { useId, type ComponentProps } from 'react';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
};

export function TextField({ label, error, hint, className = '', ...props }: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className="min-h-10 rounded-md border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand aria-invalid:border-danger"
        {...props}
      />
      {message && (
        <p id={messageId} className={`text-sm ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
```

## Tokens de diseño

`src/app/globals.css`

```css
@import 'tailwindcss';

@theme {
  --color-*: initial;
  --color-transparent: transparent;
  --color-current: currentColor;

  --color-brand: #c2410c;
  --color-brand-strong: #9a3412;
  --color-brand-soft: #ffedd5;

  --color-canvas: #f5f5f4;
  --color-surface: #ffffff;
  --color-ink: #1c1917;
  --color-muted: #57534e;
  --color-line: #e7e5e4;

  --color-success: #15803d;
  --color-success-soft: #dcfce7;
  --color-warning: #a16207;
  --color-warning-soft: #fef9c3;
  --color-danger: #b91c1c;
  --color-danger-soft: #fee2e2;

  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}

body {
  background-color: var(--color-canvas);
  color: var(--color-ink);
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
  fullName: 'Juan Pérez',
  documentId: '1234567',
  phone: '70012345',
  email: null,
  createdAt: '2026-10-16T12:00:00Z',
  updatedAt: '2026-10-16T12:00:00Z',
};

describe('CustomerTable', () => {
  it('links each customer to its detail page', () => {
    render(<CustomerTable customers={[juan]} />);

    expect(screen.getByRole('link', { name: 'Juan Pérez' })).toHaveAttribute(
      'href',
      '/clientes/c1',
    );
    expect(screen.getByRole('cell', { name: '1234567' })).toBeInTheDocument();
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

## Test del formulario

`src/features/customers/components/customer-form.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CustomerFormState } from '../types';
import { CustomerForm } from './customer-form';

describe('CustomerForm', () => {
  it('sends the typed values to the action', async () => {
    const action = vi.fn<(state: CustomerFormState, data: FormData) => Promise<CustomerFormState>>(
      async () => ({}),
    );
    render(<CustomerForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Rojas');
    await userEvent.type(screen.getByLabelText('Documento (CI o NIT)'), '7654321');
    await userEvent.type(screen.getByLabelText('Teléfono'), '76543210');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }));

    expect(action).toHaveBeenCalledOnce();
    const data = action.mock.calls[0][1];
    expect(Object.fromEntries(data)).toMatchObject({
      fullName: 'Ana Rojas',
      documentId: '7654321',
      phone: '76543210',
    });
  });

  it('shows the backend errors next to each field and keeps the values', async () => {
    const action = vi.fn(async () => ({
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
