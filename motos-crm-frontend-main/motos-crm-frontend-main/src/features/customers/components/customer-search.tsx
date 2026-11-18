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
