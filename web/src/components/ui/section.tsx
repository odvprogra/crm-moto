import type { ReactNode } from 'react';

type SectionProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export function Section({ title, description, actions, children }: SectionProps) {
  return (
    <section>
      <div className="mb-3 flex flex-col gap-2 border-b border-line pb-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-heading font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

type DetailsListProps = {
  items: { label: string; value: ReactNode }[];
};

export function DetailsList({ items }: DetailsListProps) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-caption font-medium text-muted">{item.label}</dt>
          <dd className="mt-0.5 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
