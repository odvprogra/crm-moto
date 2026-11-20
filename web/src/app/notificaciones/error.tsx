'use client';

import { PageError } from '@/components/ui/page-state';

export default function NotificationsError({ retry }: { error: unknown; retry: () => void }) {
  return <PageError message="No pudimos cargar los avisos. Inténtalo de nuevo." retry={retry} />;
}
