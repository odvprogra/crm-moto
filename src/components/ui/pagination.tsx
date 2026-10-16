import Link from 'next/link';

type PaginationProps = {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
};

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const linkClass = 'text-brand rounded-md px-3 py-2 text-sm font-medium hover:bg-brand-soft';

  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between">
      {page > 0 ? (
        <Link href={hrefFor(page - 1)} className={linkClass}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">
        Página {page + 1} de {totalPages}
      </span>
      {page + 1 < totalPages ? (
        <Link href={hrefFor(page + 1)} className={linkClass}>
          Siguiente
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
