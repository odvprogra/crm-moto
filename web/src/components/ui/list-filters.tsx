import Form from 'next/form';
import { Button, ButtonLink } from './button';
import { CONTROL } from './control';

type ListFiltersProps = {
  action: string;
  label: string;
  search?: string;
  searchPlaceholder?: string;
  status?: string;
  statusOptions?: { value: string; label: string }[];
};

export function ListFilters({
  action,
  label,
  search,
  searchPlaceholder,
  status,
  statusOptions,
}: ListFiltersProps) {
  return (
    <Form
      action={action}
      className="mb-3 flex flex-col gap-2 sm:flex-row"
      role="search"
      aria-label={label}
    >
      {searchPlaceholder && (
        <>
          <label htmlFor={`${action}-search`} className="sr-only">
            Buscar
          </label>
          <input
            id={`${action}-search`}
            name="search"
            type="search"
            defaultValue={search}
            placeholder={searchPlaceholder}
            className={`${CONTROL} flex-1`}
          />
        </>
      )}
      {statusOptions && (
        <>
          <label htmlFor={`${action}-status`} className="sr-only">
            Estado
          </label>
          <select
            id={`${action}-status`}
            name="status"
            defaultValue={status ?? ''}
            className={CONTROL}
          >
            <option value="">Todos los estados</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}
      <Button type="submit" variant="secondary">
        Filtrar
      </Button>
      {(search || status) && (
        <ButtonLink href={action} variant="secondary">
          Limpiar
        </ButtonLink>
      )}
    </Form>
  );
}

export function pageHref(
  base: string,
  page: number,
  filters: Record<string, string | undefined>,
): string {
  const query = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      query.set(key, value);
    }
  }
  return `${base}?${query}`;
}
