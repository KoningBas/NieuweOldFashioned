import type { ReactNode } from 'react';

interface Props {
  id?: string;
  /** Purely atmospheric, so it carries no alt text. */
  image: string;
  eyebrow: string;
  title: string;
  intro: string;
  /** The buttons. */
  children: ReactNode;
}

export function Hero({ id, image, eyebrow, title, intro, children }: Props) {
  return (
    <section id={id} className="relative grid grid-cols-1 min-h-[max(760px,min(66.67vw,100svh))]">
      <div className="absolute inset-0 overflow-hidden">
        <img src={image} alt="" className="h-full w-full object-cover" />
        <div className="hero-shade absolute inset-0" />
      </div>

      <div className="hero-text relative mx-auto flex w-full max-w-4xl flex-col items-center justify-end gap-4 px-6 pb-16 pt-32 text-center sm:px-8 lg:justify-center lg:pb-0 lg:pt-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="font-heading text-5xl max-[374px]:text-4xl sm:text-6xl lg:text-7xl leading-tight tracking-[-0.02em] text-white text-balance">
          {title}
        </h1>
        <p className="mt-1 max-w-xl font-body text-base sm:text-lg leading-relaxed text-white/90 text-balance">{intro}</p>
        <div className="flex w-full flex-col justify-center gap-3 pt-4 sm:w-auto sm:flex-row sm:flex-wrap">{children}</div>
      </div>
    </section>
  );
}
