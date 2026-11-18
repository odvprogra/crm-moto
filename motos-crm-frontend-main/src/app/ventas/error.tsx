'use client';

import { PageError } from '@/components/ui/page-state';

export default function SalesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar la información de ventas. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
