'use client';

import { PageError } from '@/components/ui/page-state';

export default function UsersError({ retry }: { error: unknown; retry: () => void }) {
  return <PageError message="No pudimos cargar los usuarios. Inténtalo de nuevo." retry={retry} />;
}
