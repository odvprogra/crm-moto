'use client';

import { PageError } from '@/components/ui/page-state';

export default function CustomersError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageError
      message="No pudimos cargar los clientes. Revisa tu conexión e inténtalo de nuevo."
      retry={retry}
    />
  );
}
