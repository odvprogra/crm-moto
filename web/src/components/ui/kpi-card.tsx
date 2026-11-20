type KpiCardProps = {
  label: string;
  value: string;
  hint?: string;
};

export function KpiCard({ label, value, hint }: KpiCardProps) {
  return (
    <div className="rounded-sm border border-line bg-surface px-4 py-3">
      <p className="text-caption font-medium text-muted">{label}</p>
      <p className="mt-1 text-display font-semibold text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-caption text-muted">{hint}</p>}
    </div>
  );
}
