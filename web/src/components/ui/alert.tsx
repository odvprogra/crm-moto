import type { ReactNode } from 'react';
import { Icon } from './icon';

const BOX = 'flex items-start gap-2.5 rounded-sm border px-4 py-3';

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className={`${BOX} border-danger bg-canvas text-danger`}>
      <Icon name="alert" className="mt-0.5 size-4" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

type NoticeProps = {
  tone?: 'attention' | 'success';
  children: ReactNode;
};

export function Notice({ tone = 'attention', children }: NoticeProps) {
  return (
    <div
      role="status"
      className={`${BOX} ${
        tone === 'success'
          ? 'border-accent-muted bg-accent-subtle text-accent'
          : 'border-line bg-surface font-medium text-ink'
      }`}
    >
      <Icon name={tone === 'success' ? 'check' : 'info'} className="mt-0.5 size-4" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
