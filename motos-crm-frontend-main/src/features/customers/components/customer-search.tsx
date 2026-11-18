import Form from 'next/form';
import { Button, ButtonLink } from '@/components/ui/button';
import { CONTROL } from '@/components/ui/control';
import { CUSTOMER_TYPE_OPTIONS } from '@/lib/labels';

export function CustomerSearch({ search, type }: { search?: string; type?: string }) {
  return (
    <Form action="/clientes" className="mb-3 flex flex-col gap-2 sm:flex-row" role="search">
      <label htmlFor="customer-search" className="sr-only">
        Buscar clientes
      </label>
      <input
        id="customer-search"
        name="search"
        type="search"
        defaultValue={search}
        placeholder="Buscar por nombre, documento, teléfono o correo"
        className={`${CONTROL} flex-1`}
      />
      <label htmlFor="customer-type" className="sr-only">
        Tipo
      </label>
      <select id="customer-type" name="type" defaultValue={type ?? ''} className={CONTROL}>
        <option value="">Todos</option>
        {CUSTOMER_TYPE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
      {(search || type) && (
        <ButtonLink href="/clientes" variant="secondary">
          Limpiar
        </ButtonLink>
      )}
    </Form>
  );
}
