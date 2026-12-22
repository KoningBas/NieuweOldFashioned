import { SectionHeading } from '../../shared/components/SectionHeading';
import { ARRANGEMENTEN, type Arrangement } from '../lib/reservering';

const KAARTEN: { naam: Arrangement; omschrijving: string; foto: string; alt: string }[] = [
  {
    naam: 'Bites',
    omschrijving:
      'Een ruime borrelplank die tijdens de workshop op tafel komt. Genoeg om de avond op te bouwen, zonder dat je aan tafel gaat zitten.',
    foto: '/OldImages/bites-borrelplank.jpg',
    alt: 'Borrelplank op gouden schalen: nacho’s, kip, calamares, krulfriet en salade, met twee cocktails erbij',
  },
  {
    naam: 'Streetfood',
    omschrijving:
      'Een compleet avondarrangement in twee gangen: een voorgerecht en een hoofdgerecht. Je maakt je cocktails, daarna schuif je aan.',
    foto: '/OldImages/streetfood-spareribs.jpg',
    alt: 'Gelakte spareribs in krantenpapier op een houten plank, met een cocktail op de achtergrond',
  },
];

export function ArrangementenSection() {
  return (
    <section
      id="arrangementen"
      className="py-12 md:py-28 px-6 md:px-10 bg-surface-elevated/40 scroll-mt-24"
    >
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 md:mb-16">
          <SectionHeading
            eyebrow="Kies je eetarrangement"
            title="Bites of Streetfood"
            intro="Bij een workshop in de bar eet je mee. Je kiest vooraf Bites of Streetfood, en dat bepaalt meteen de prijs en hoe lang je blijft."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          {KAARTEN.map((a) => (
            <div key={a.naam} className="flex flex-col">
              <div className="relative rounded-card overflow-hidden aspect-[3/2] md:aspect-[4/3] bg-surface-elevated shadow-photo">
                <img src={a.foto} alt={a.alt} loading="lazy" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-4 mt-5 md:mt-7">
                <h3 className="font-heading text-2xl md:text-3xl text-white tracking-snug">{a.naam}</h3>
                <p className="font-heading text-xl md:text-2xl text-gold-light whitespace-nowrap">{ARRANGEMENTEN[a.naam].prijs}</p>
              </div>

              <p className="font-body text-base text-prose mt-1">{ARRANGEMENTEN[a.naam].duur}</p>

              <p className="text-prose text-base md:text-lg leading-copy-lg mt-3 md:mt-4 max-w-[52ch] text-pretty">
                {a.omschrijving}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
