import type { ReactNode } from 'react';

interface Props {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: 'center' | 'left';
}

export function SectionHeading({ eyebrow, title, intro, align = 'center' }: Props) {
  return (
    <div className={align === 'center' ? 'mx-auto flex max-w-3xl flex-col items-center text-center' : ''}>
      <p className="eyebrow mb-3 md:mb-4">{eyebrow}</p>
      <h2 className="font-heading text-3xl md:text-5xl tracking-title text-balance">{title}</h2>
      {intro && (
        <p className="mt-4 md:mt-6 max-w-xl text-prose text-base md:text-xl leading-copy md:leading-copy-lg text-pretty">
          {intro}
        </p>
      )}
    </div>
  );
}
