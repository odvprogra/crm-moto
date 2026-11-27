import Link from 'next/link';
import type { ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-strong',
  secondary: 'border border-line bg-canvas text-ink hover:border-muted hover:bg-surface',
  danger: 'border border-line bg-canvas text-ink hover:border-danger hover:text-danger',
};

const BASE =
  'inline-flex min-h-8 items-center justify-center rounded-sm px-3 text-body font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-10';

type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant };

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant };

export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return <Link className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}

type ButtonAnchorProps = ComponentProps<'a'> & { variant?: ButtonVariant };

export function ButtonAnchor({ variant = 'primary', className = '', ...props }: ButtonAnchorProps) {
  return <a className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}
