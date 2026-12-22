import { useCallback, useEffect, useRef, useState } from 'react';
import { SectionHeading } from './SectionHeading';

export interface CarouselPhoto {
  src: string;
  alt: string;
  /** Tailwind object-position class, when the centre is the wrong crop. */
  position?: string;
}

interface Props {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  photos: CarouselPhoto[];
}

const dot = (active: boolean) =>
  `block h-1.5 rounded-full transition-[width,background-color] duration-slow ${active ? 'w-5 bg-gold-light' : 'w-1.5 bg-white/25'}`;

/** Swipeable photo strip: one photo at a time on a phone, several plus arrows from 768px. */
export function Carousel({ id, eyebrow, title, intro, photos }: Props) {
  const track = useRef<HTMLDivElement>(null);
  // A stop is a scroll position a photo snaps to. How many there are depends on
  // how many photos fit, so they are measured again when the strip resizes.
  const [stops, setStops] = useState<number[]>(() => photos.map(() => 0));
  const [active, setActive] = useState(0);

  const syncActive = useCallback((positions: number[]) => {
    const left = track.current?.scrollLeft ?? 0;
    const distance = positions.map((position) => Math.abs(position - left));
    setActive(distance.indexOf(Math.min(...distance)));
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const end = Math.max(0, el.scrollWidth - el.clientWidth);
      const slides = Array.from(el.children) as HTMLElement[];
      const positions: number[] = [];
      for (const slide of slides) {
        const left = Math.min(slide.offsetLeft - slides[0].offsetLeft, end);
        if (!positions.some((position) => Math.abs(position - left) < 8)) positions.push(left);
      }
      setStops(positions);
      syncActive(positions);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [syncActive]);

  function scrollTo(index: number) {
    // Smooth or instant is up to the scroll-smooth classes on the strip.
    track.current?.scrollTo({ left: stops[Math.max(0, Math.min(index, stops.length - 1))] });
  }

  return (
    <section id={id} className="py-12 md:py-28 px-6 md:px-10 bg-surface-elevated/40 scroll-mt-24">
      <SectionHeading eyebrow={eyebrow} title={title} intro={intro} />

      <div className="mx-auto mt-8 max-w-7xl md:mt-14">
        <div className="relative -mx-6 md:mx-0">
          <div
            ref={track}
            role="group"
            aria-label={`Foto's: ${title}`}
            // A strip that scrolls has to be reachable by keyboard: the arrow keys move it.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            onScroll={() => syncActive(stops)}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-1 scroll-px-6 [scrollbar-width:none] md:gap-4 md:scroll-smooth md:px-0 md:scroll-px-0 motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
          >
            {photos.map((photo) => (
              <div
                key={photo.src}
                className="aspect-[4/5] w-[80%] shrink-0 snap-start overflow-hidden rounded-card bg-surface-elevated shadow-photo md:w-[44%] lg:w-[29%]"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  className={`h-full w-full object-cover ${photo.position ?? ''}`}
                />
              </div>
            ))}
          </div>

          <Arrow side="left" label="Vorige foto's" disabled={active === 0} onClick={() => scrollTo(active - 1)} />
          <Arrow side="right" label="Volgende foto's" disabled={active >= stops.length - 1} onClick={() => scrollTo(active + 1)} />
        </div>

        {/* On a phone the dots only show how far along you are; swiping does the work. */}
        <div className="js-only mt-4 flex justify-center gap-2 md:hidden" aria-hidden="true">
          {stops.map((_, i) => (
            <span key={i} className={dot(i === active)} />
          ))}
        </div>
        <div className="js-only mt-4 hidden justify-center md:flex">
          {stops.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => scrollTo(i)}
              aria-label={`Ga naar fotogroep ${i + 1}`}
              aria-current={i === active}
              className="grid min-h-11 min-w-[44px] place-items-center rounded-control"
            >
              <span className={dot(i === active)} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

interface ArrowProps {
  side: 'left' | 'right';
  label: string;
  disabled: boolean;
  onClick: () => void;
}

function Arrow({ side, label, disabled, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`js-only absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-sm transition-[opacity,background-color,border-color,color,transform] duration-base hover:border-gold-light/60 hover:bg-black/75 hover:text-gold-light active:scale-95 disabled:pointer-events-none disabled:opacity-0 md:grid ${side === 'left' ? 'left-3' : 'right-3'}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points={side === 'left' ? '15 18 9 12 15 6' : '9 18 15 12 9 6'} />
      </svg>
    </button>
  );
}
