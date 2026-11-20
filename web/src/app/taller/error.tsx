'use client';

import { PageError } from '@/components/ui/page-state';

export default function WorkshopError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar el taller. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
