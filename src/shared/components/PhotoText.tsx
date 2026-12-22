import type { CSSProperties, ReactNode } from 'react';

interface Props {
  id: string;
  eyebrow: string;
  title: string;
  photo: {
    src: string;
    alt: string;
    /** Crop and colour correction for this one photo. */
    style?: CSSProperties;
    /** Opacity class for the warm layer that pulls a photo towards the gold palette. */
    warmth?: string;
  };
  photoSide?: 'left' | 'right';
  elevated?: boolean;
  /** Paragraphs. */
  children: ReactNode;
  /** What follows the copy: a button, or an aside with its own link. */
  after?: ReactNode;
}

/** A photo with copy next to it from 1024px, and the copy below the photo on anything narrower. */
export function PhotoText({ id, eyebrow, title, photo, photoSide = 'left', elevated, children, after }: Props) {
  return (
    <section
      id={id}
      className={`py-12 md:py-28 px-6 md:px-10 scroll-mt-24 ${elevated ? 'bg-surface-elevated' : ''}`}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-6 md:gap-10 lg:grid-cols-2 lg:gap-16">
        <div
          className={`relative aspect-[4/5] md:aspect-[3/2] lg:aspect-[4/5] overflow-hidden rounded-card bg-surface-elevated shadow-photo ${photoSide === 'right' ? 'lg:order-2' : ''}`}
        >
          <img src={photo.src} alt={photo.alt} className="h-full w-full object-cover" style={photo.style} loading="lazy" />
          {photo.warmth && <div className={`absolute inset-0 bg-gold-light mix-blend-multiply ${photo.warmth}`} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent to-50%" />
        </div>

        <div>
          <p className="eyebrow mb-3 md:mb-4">{eyebrow}</p>
          <h2 className="font-heading text-3xl md:text-5xl tracking-[-0.02em] text-balance lg:[text-wrap:normal]">{title}</h2>
          <div className="mt-4 flex flex-col gap-4 text-prose text-base leading-[1.6] text-pretty md:mt-6 md:gap-5 md:text-xl md:leading-[1.7]">
            {children}
          </div>
          {after && <div className="mt-7 md:mt-9">{after}</div>}
        </div>
      </div>
    </section>
  );
}
