import type { ReactNode } from 'react';
import type { StatusInfo, Tone } from '@/lib/labels';

const MARKS: Record<Tone, ReactNode> = {
  pending: <circle cx="8" cy="8" r="5.25" strokeWidth="1.5" className="stroke-muted" />,
  active: (
    <>
      <circle cx="8" cy="8" r="5.25" strokeWidth="1.5" className="stroke-accent" />
      <path d="M8 4.5a3.5 3.5 0 0 1 0 7z" className="fill-accent" />
    </>
  ),
  done: (
    <>
      <circle cx="8" cy="8" r="6" className="fill-accent" />
      <path d="m5.4 8.2 1.8 1.8 3.4-3.7" strokeWidth="1.5" className="stroke-on-accent" />
    </>
  ),
  closed: <path d="m3.5 8.5 3 3 6-6.5" strokeWidth="1.5" className="stroke-muted" />,
  cancelled: <path d="m4.5 4.5 7 7m0-7-7 7" strokeWidth="1.5" className="stroke-muted" />,
  attention: (
    <>
      <path
        d="M7.1 2.6 1.6 12a1 1 0 0 0 .9 1.5h11a1 1 0 0 0 .9-1.5L8.9 2.6a1 1 0 0 0-1.8 0z"
        strokeWidth="1.5"
        className="stroke-ink"
      />
      <path d="M8 6.5v2.6M8 11.3h.01" strokeWidth="1.5" className="stroke-ink" />
    </>
  ),
};

const LABELS: Record<Tone, string> = {
  pending: 'text-ink',
  active: 'text-ink',
  done: 'text-ink',
  closed: 'text-muted',
  cancelled: 'text-muted',
  attention: 'font-semibold text-ink',
};

export function StatusBadge({ label, tone }: StatusInfo) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-body whitespace-nowrap ${LABELS[tone]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-3.5 shrink-0"
      >
        {MARKS[tone]}
      </svg>
      {label}
    </span>
  );
}
