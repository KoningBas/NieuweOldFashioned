import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';

interface Look {
  variant?: 'primary' | 'ghost';
  /** `md` in the page, `sm` in the header, in forms and next to body copy. */
  size?: 'md' | 'sm';
}

type Props = Look &
  (
    | (AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })
    | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
  );

// Whole class names: Tailwind drops the styles of a name it cannot read in the source.
const VARIANT = { primary: 'btn-primary', ghost: 'btn-ghost' };
const SIZE = {
  md: 'px-8 py-4 text-base sm:text-lg',
  sm: 'min-h-11 px-4 py-2 text-sm sm:px-5 sm:text-base',
};

/** The site's one button. With `href` it is a link, without it a `<button>`. */
export function Button({ variant = 'primary', size = 'md', className = '', ...rest }: Props) {
  const look = `${VARIANT[variant]} inline-flex items-center justify-center gap-2 rounded-control text-center font-body no-underline ${SIZE[size]} ${className}`;

  if (rest.href !== undefined) {
    const { children, ...anchor } = rest;
    return <a {...anchor} className={look}>{children}</a>;
  }
  return <button type="button" {...rest} className={look} />;
}
