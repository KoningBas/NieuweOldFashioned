import { Button } from '../shared/components/Button';
import { Carousel } from '../shared/components/Carousel';
import { Faq } from '../shared/components/Faq';
import { Footer } from '../shared/components/Footer';
import { Hero } from '../shared/components/Hero';
import { Nav } from '../shared/components/Nav';
import { PhotoText } from '../shared/components/PhotoText';
import { ArrangementenSection } from './components/ArrangementenSection';
import { ReserveringSection } from './components/ReserveringSection';
import { FAQS, PHOTOS } from './content';

export function App() {
  return (
    <>
      <Nav active="workshops" cta={{ href: '#reserveren', label: 'Reserveer een workshop', short: 'Reserveer' }} />
      <main id="hoofdinhoud" tabIndex={-1}>
        <Hero
          image="/OldImages/Oldmuur.png"
          eyebrow="Vanaf 4 personen"
          // The soft hyphen lets a phone break the word after "Cocktail".
          title={'Cocktail\u00ADworkshops'}
          intro="Shaker in je hand, bartender ernaast. Je maakt twee cocktails, leert je tools kennen en drinkt wat je zelf schudt. In onze bar in Rijssen of bij jou op locatie."
        >
          <Button href="#reserveren">Reserveer een workshop</Button>
          <Button variant="ghost" href="#arrangementen">Bekijk de arrangementen</Button>
        </Hero>

        <PhotoText
          id="zo-werkt-het"
          eyebrow="Zo werkt het"
          title="Twee cocktails, jouw handen"
          photo={{
            src: '/OldImages/Vuurcock.png',
            alt: 'Cocktail met vuurgarnering, gemaakt tijdens een workshop bij The Old Fashioned',
          }}
          after={
            // The same workshop, but we come to the guest. Booked on the Op Locatie page.
            <div className="flex flex-col items-start gap-4 border-t border-line pt-6 md:gap-6 md:pt-8">
              <p className="text-prose text-base md:text-xl leading-copy md:leading-copy-lg">
                <span className="text-white">Liever ergens anders?</span> Vanaf 15 personen komen we naar je toe: thuis,
                op kantoor of in een zaal. Tools, glaswerk en de bartender gaan mee.
              </p>
              <Button variant="ghost" size="sm" href="/locatie/#offerte">
                Workshops op locatie
                <span aria-hidden="true">&rarr;</span>
              </Button>
            </div>
          }
        >
          {/* A phone gets the short version. */}
          <p className="md:hidden">
            Je krijgt je eigen set tools: shaker, strainer, jigger. De bartender laat zien waar elk stuk voor dient, en
            waarom de verhoudingen in een recept kloppen.
          </p>
          <p className="md:hidden">
            Samen maak je twee cocktails. Welke twee kies je in overleg met de bartender, van een Pornstar Martini tot een
            Amaretto Sour of een Mojito. Zonder alcohol kan ook, met dezelfde techniek en dezelfde presentatie.
          </p>

          <p className="hidden md:block">
            Je staat achter je eigen set tools: shaker, strainer, jigger. De bartender laat zien waar elk stuk voor dient,
            hoe je een goede shake opbouwt, en waarom de verhoudingen in een recept kloppen. Geen show om naar te kijken,
            maar werk dat je zelf doet.
          </p>
          <p className="hidden md:block">
            Samen maak je twee cocktails. Welke twee kies je in overleg met de bartender: een Pornstar Martini, een
            Amaretto Sour, een Mojito. Elk recept nemen we door, van de basis tot de garnering. Drinkt iemand geen
            alcohol? Dan schud je dezelfde cocktails zonder sterke drank.
          </p>
          <p className="hidden md:block">
            Wat je maakt, drink je zelf op. Wil je na afloop nog iets van de kaart, dan schenken we door voor 9 euro per
            cocktail.
          </p>
        </PhotoText>

        <Carousel
          id="verloop"
          eyebrow="Het verloop"
          title="Zo ziet een workshop eruit"
          intro="Eerst de tools en de techniek, dan shaken, proeven en bijstellen tot het glas klopt. Reken op anderhalf tot twee uur met Bites, en op twee tot tweeënhalf uur als je er Streetfood bij neemt."
          photos={PHOTOS}
        />

        <ArrangementenSection />

        <Faq intro="De vragen die we het vaakst krijgen over onze workshops, met het antwoord erbij." items={FAQS} />

        <ReserveringSection />
      </main>
      <Footer page="workshops" />
    </>
  );
}
