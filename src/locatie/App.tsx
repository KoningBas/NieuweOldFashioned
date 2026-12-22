import { Button } from '../shared/components/Button';
import { Carousel } from '../shared/components/Carousel';
import { Faq } from '../shared/components/Faq';
import { Footer } from '../shared/components/Footer';
import { Hero } from '../shared/components/Hero';
import { Nav } from '../shared/components/Nav';
import { PhotoText } from '../shared/components/PhotoText';
import { QuoteWizard } from './components/QuoteWizard/QuoteWizard';
import { FAQS, PHOTOS } from './content';

export function App() {
  return (
    <>
      <Nav active="locatie" cta={{ href: '#offerte', label: 'Vraag een offerte aan', short: 'Offerte' }} />
      <main id="hoofdinhoud" tabIndex={-1}>
        <Hero
          image="/OldImages/AbgarLocatie.jpg"
          eyebrow="Op jouw locatie"
          title="Cocktails op Locatie"
          intro="Bruiloft, bedrijfsborrel of gewoon thuis: wij bouwen de bar op waar jij hem wilt hebben. Het cocktailmenu kiezen we samen."
        >
          <Button href="#offerte">Vraag een offerte aan</Button>
          <Button variant="ghost" href="#cocktailkaart">Onze cocktails</Button>
        </Hero>

        <PhotoText
          id="onze-aanpak"
          eyebrow="Onze aanpak"
          title="Wij verzorgen de complete ervaring"
          photo={{
            src: '/OldImages/Vuurcock.png',
            alt: 'Close-up van een cocktail met vuurgarnering bij The Old Fashioned',
          }}
        >
          {/* A phone gets the short version. */}
          <p className="md:hidden">
            Van bartenders tot materialen: The Old Fashioned neemt de complete cocktailervaring mee naar jouw locatie,
            met dezelfde huisgemaakte siropen, verse ingrediënten en signature recepten als in onze bar in Rijssen.
          </p>
          <p className="md:hidden">
            We stellen een cocktailmenu op maat samen, van tijdloze klassiekers tot creaties met rook en vuur, en bouwen
            op de dag zelf een volledige bar op. Jij hoeft niets te regelen, behalve genieten.
          </p>

          <p className="hidden md:block">
            Van materialen tot bartenders: The Old Fashioned neemt de volledige cocktailervaring mee naar jouw locatie.
            Onze bartenders werken met dezelfde huisgemaakte siropen, verse ingrediënten en signature recepten als in de
            bar in Rijssen, alleen dan bij jou op het feest.
          </p>
          <p className="hidden md:block">
            We beginnen met een gesprek over de gelegenheid, het gezelschap en de smaken die jullie zoeken. Op basis
            daarvan stellen we een cocktailmenu op maat samen, van tijdloze klassiekers tot verrassende creaties met rook
            en vuur.
          </p>
          <p className="hidden md:block">
            Op de dag zelf bouwen we een complete bar op, verzorgen glaswerk, ijs en garnering, en serveren met oog voor
            detail. Of het nu gaat om een bruiloft, bedrijfsborrel of intieme workshop bij je thuis: wij zorgen dat de
            sfeer, smaak en presentatie kloppen. Jij hoeft niets te regelen, behalve genieten.
          </p>
        </PhotoText>

        <Carousel
          id="cocktailkaart"
          eyebrow="De cocktailkaart"
          title="Proef de sfeer van onze cocktails"
          intro="Van rijke klassiekers tot eigenzinnige creaties met rook, vuur en verse seizoensingrediënten: onze kaart brengt de sfeer van The Old Fashioned naar jouw evenement."
          photos={PHOTOS}
        />

        <Faq
          intro="De vragen die we het vaakst krijgen over cocktails op locatie, met het antwoord erbij."
          items={FAQS}
        />

        <QuoteWizard />
      </main>
      <Footer page="locatie" />
    </>
  );
}
