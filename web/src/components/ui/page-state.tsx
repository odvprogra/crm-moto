'use client';

import { Alert } from './alert';
import { Button } from './button';
import { Skeleton } from './skeleton';

export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function PageError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Alert>{message}</Alert>
      <div>
        <Button onClick={() => retry()}>Reintentar</Button>
      </div>
    </div>
  );
}
