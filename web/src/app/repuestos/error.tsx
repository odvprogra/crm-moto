'use client';

import { PageError } from '@/components/ui/page-state';

export default function PartsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar los repuestos. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
