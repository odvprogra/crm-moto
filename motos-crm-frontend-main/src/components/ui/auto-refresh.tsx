'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type AutoRefreshProps = {
  intervalMs?: number;
  attempts?: number;
};

export function AutoRefresh({ intervalMs = 2000, attempts = 15 }: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    let remaining = attempts;
    const timer = setInterval(() => {
      remaining -= 1;
      router.refresh();
      if (remaining <= 0) {
        clearInterval(timer);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [router, intervalMs, attempts]);

  return (
    <p role="status" className="text-caption text-muted">
      Esta página se actualiza sola mientras tanto.
    </p>
  );
}
