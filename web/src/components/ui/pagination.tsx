import Link from 'next/link';

type PaginationProps = {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
};

const PAGE_LINK =
  'inline-flex min-h-8 items-center rounded-sm px-2.5 font-medium text-accent hover:bg-accent-subtle pointer-coarse:min-h-10';

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav aria-label="Paginación" className="mt-3 flex items-center justify-between">
      {page > 0 ? (
        <Link href={hrefFor(page - 1)} className={PAGE_LINK}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span className="text-caption font-medium text-muted">
        Página {page + 1} de {totalPages}
      </span>
      {page + 1 < totalPages ? (
        <Link href={hrefFor(page + 1)} className={PAGE_LINK}>
          Siguiente
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
