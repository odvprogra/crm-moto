'use client';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function CustomersError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Alert>No pudimos cargar los clientes. Revisa tu conexión e inténtalo de nuevo.</Alert>
      <div>
        <Button onClick={() => retry()}>Reintentar</Button>
      </div>
    </div>
  );
}
