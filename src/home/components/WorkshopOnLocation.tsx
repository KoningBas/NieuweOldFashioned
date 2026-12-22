import { Button } from '../../shared/components/Button';

/** Photo on top of the copy below 1024px, behind it from there. */
export function WorkshopOnLocation() {
  return (
    <section id="op-locatie" className="relative scroll-mt-24 bg-surface-elevated lg:grid lg:min-h-[clamp(400px,45vw,650px)]">
      <div className="relative h-[280px] overflow-hidden lg:absolute lg:inset-0 lg:h-auto">
        <img src="/OldImages/AbgarLocatie.jpg" alt="" className="h-full w-full -scale-x-100 object-cover" loading="lazy" />
        <div className="side-shade absolute inset-0 hidden lg:block" />
      </div>

      <div className="relative flex flex-col gap-4 px-6 py-10 sm:items-start lg:mx-auto lg:w-full lg:max-w-5xl lg:justify-center lg:px-12 lg:py-8">
        <p className="eyebrow">Cocktail Experience</p>
        <h2 className="font-heading text-3xl sm:text-4xl lg:text-5xl leading-tight tracking-[-0.02em]">
          Workshop<br />Op Locatie
        </h2>
        <p className="max-w-md lg:max-w-sm xl:max-w-md font-body text-base sm:text-lg leading-relaxed text-pretty text-prose">
          Wij komen naar jou toe. Onze bartender neemt shakers, ijs, glaswerk en verse ingrediënten mee, en bouwt een
          bar op waar jij wilt: thuis, op kantoor of in een zaal.
        </p>
        <p className="mb-2 max-w-md lg:max-w-sm xl:max-w-md font-body text-base sm:text-lg leading-relaxed text-pretty text-prose">
          Je maakt twee cocktails onder begeleiding, shots inbegrepen. Drinkt er iemand niet? Die maakt dezelfde
          cocktails alcoholvrij.
        </p>
        <Button href="/workshops/" className="mt-1">Meer over workshops op locatie</Button>
      </div>
    </section>
  );
}
