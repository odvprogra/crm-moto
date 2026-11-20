'use client';

import { PageError } from '@/components/ui/page-state';

export default function CatalogError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar el catálogo. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
