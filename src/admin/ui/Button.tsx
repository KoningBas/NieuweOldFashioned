import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentType, ReactNode, SVGProps } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type IconType = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

interface Look {
  /** One primary per screen: gold marks the main action. */
  variant?: ButtonVariant;
  /** `lg` is the main action of a phone screen; it shrinks back from 768. */
  size?: 'md' | 'lg';
  icon?: IconType;
  /** Shows a spinner, keeps focus and ignores further clicks. */
  busy?: boolean;
  /** Below 768 only the icon shows; the words are still read out. */
  compact?: boolean;
  children: ReactNode;
}

type AsButton = Look & { to?: undefined; href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>;
type AsLink = Look & { to: LinkProps['to']; href?: undefined } & Omit<LinkProps, 'to' | 'children'>;
type AsAnchor = Look & { href: string; to?: undefined } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children'>;

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-gold text-on-gold hover:bg-gold-light active:bg-gold-dark',
  secondary: 'border border-field text-ink hover:bg-surface-raised active:bg-line',
  quiet: 'text-gold-light hover:bg-surface-raised active:bg-line',
  danger: 'border border-danger text-danger hover:bg-danger/10 active:bg-danger/15',
};

export function buttonClass(variant: ButtonVariant = 'secondary', size: 'md' | 'lg' = 'md') {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-field px-4 text-body font-medium transition-colors duration-fast ${
    size === 'lg' ? 'min-h-12 md:min-h-11' : 'min-h-11'
  } ${VARIANTS[variant]} disabled:pointer-events-none disabled:border-transparent disabled:bg-surface-raised disabled:text-muted`;
}

export function Button(props: AsButton | AsLink | AsAnchor) {
  const { variant, size, icon: Icon, busy = false, compact = false, children, className = '', ...rest } = props;
  const cls = `${buttonClass(variant, size)} ${compact ? 'max-md:w-11 max-md:px-0' : ''} ${className}`;
  const content = (
    <>
      {busy ? <Spinner size={18} /> : Icon && <Icon size={18} className="shrink-0" />}
      <span className={compact ? 'sr-only md:not-sr-only' : 'min-w-0'}>{children}</span>
      {busy && <span className="sr-only">, bezig</span>}
    </>
  );

  if (rest.to !== undefined) return <Link {...(rest as LinkProps)} className={cls}>{content}</Link>;
  if (rest.href !== undefined) {
    return <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} className={cls}>{content}</a>;
  }

  const button = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      type="button"
      {...button}
      // Not `disabled`: that would drop keyboard focus while the work runs.
      aria-disabled={busy || undefined}
      onClick={(e) => {
        if (busy) { e.preventDefault(); return; }
        button.onClick?.(e);
      }}
      className={cls}
    >
      {content}
    </button>
  );
}
