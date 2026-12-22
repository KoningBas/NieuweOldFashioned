import { SectionHeading } from '../../shared/components/SectionHeading';

const TILES = [
  { label: 'Signature cocktails', src: '/OldImages/Vuurcock.png', alt: 'Cocktail met een vlam, geshaket achter de bar in Rijssen' },
  { label: 'Food & Bites', src: '/OldImages/SushiFoodBites.jpg', alt: 'Sushi en bites op de bar' },
  { label: 'High Cocktail', src: '/OldImages/HighCocktail.jpg', alt: 'Cocktail met schuimlaag in een laag glas, geserveerd op een schoteltje' },
];

export function AboutTiles() {
  return (
    <section id="over-ons" className="scroll-mt-24 bg-surface px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-[1180px]">
        <SectionHeading
          eyebrow="Over The Old Fashioned"
          title="Cocktails met vakmanschap"
          intro="The Old Fashioned is een cocktailbar in het centrum van Rijssen. Een historisch pand, een moderne kaart. Van signature cocktails tot workshops en bartending op jouw feest: alles maken we met de hand."
        />

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:grid-cols-3 sm:gap-5">
          {TILES.map((tile) => (
            <div key={tile.src} className="relative aspect-square overflow-hidden rounded-sm">
              <img src={tile.src} alt={tile.alt} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              {/* Warms the photo towards the brand, then darkens the edge under the label. */}
              <div className="absolute inset-0 bg-surface-warm opacity-[0.42] mix-blend-multiply" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 via-30% to-transparent to-70%" />
              <p className="absolute inset-x-0 bottom-0 p-4 font-body text-sm uppercase leading-[1.3] tracking-[0.13em] text-gold-light lg:text-base lg:tracking-[0.16em]">
                {tile.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
