import { Button } from '../shared/components/Button';
import { Footer } from '../shared/components/Footer';
import { Hero } from '../shared/components/Hero';
import { Nav } from '../shared/components/Nav';
import { PhotoText } from '../shared/components/PhotoText';
import { Reveal } from '../shared/components/Reveal';
import { AboutTiles } from './components/AboutTiles';
import { HoursAndAddress } from './components/HoursAndAddress';
import { WorkshopOnLocation } from './components/WorkshopOnLocation';
import { useOpeningHours } from './useOpeningHours';

export function App() {
  const hours = useOpeningHours();

  return (
    <>
      <Nav active="bar" />
      <main id="hoofdinhoud" tabIndex={-1}>
        <Hero
          id="hero"
          image="/OldImages/Oldmuur.png"
          eyebrow="Cocktailbar Rijssen"
          title="The Old Fashioned"
          intro="Alles wat je drinkt maken we met de hand. In onze bar in Rijssen, of bij jou op locatie."
        >
          <Button href="/workshops/#reserveren">Reserveer een workshop</Button>
          <Button variant="ghost" href="#over-ons">Ontdek de bar</Button>
        </Hero>

        <Reveal>
          <AboutTiles />
        </Reveal>

        <Reveal>
          <PhotoText
            id="bartending"
            elevated
            eyebrow="Bartending op locatie"
            title="Wij verzorgen de complete ervaring"
            photo={{
              src: '/OldImages/paco-bas.jpeg',
              alt: 'Twee bartenders in gilet en opgestroopte mouwen, klaar voor de gasten bij de ingang',
              // Taken in daylight: the warm layer takes the green out, but stays
              // thin because the photo closes up fast.
              style: {
                objectPosition: 'center 22%',
                filter: 'sepia(0.14) saturate(0.95) contrast(1.03) brightness(1.14)',
              },
              warmth: 'opacity-[0.14]',
            }}
            after={<Button href="/locatie/">Meer informatie</Button>}
          >
            <p>
              Wij nemen de bar mee. Onze bartenders komen met shakers, ijs, glaswerk en verse ingrediënten naar jouw
              locatie, en werken met dezelfde huisgemaakte siropen en signature recepten als in de bar in Rijssen.
            </p>
            <p>
              Vooraf stellen we een cocktailkaart samen die past bij het gezelschap, van klassiekers tot creaties met
              rook en vuur. Op de dag zelf bouwen we op, schenken we, en ruimen we achteraf alles weer op.
            </p>
          </PhotoText>
        </Reveal>

        <Reveal>
          <PhotoText
            id="workshops"
            eyebrow="Samen cocktails maken"
            title="Workshops in de Bar"
            photoSide="right"
            photo={{
              src: '/OldImages/hostess-indy.jpg',
              alt: 'Hostess Indy serveert twee signature cocktails op een dienblad tijdens een feest',
              // The warm layer pulls the purple stage light towards the gold palette.
              style: {
                objectPosition: 'center 20%',
                filter: 'sepia(0.3) saturate(1.05) hue-rotate(-14deg) contrast(1.04)',
              },
              warmth: 'opacity-40',
            }}
            after={<Button href="/workshops/">Meer over de workshops</Button>}
          >
            <p>
              Je staat achter onze bar, met een bartender naast je. Twee cocktails maak je zelf: shaken, proeven,
              bijstellen tot het klopt. Daarna drink je ze op.
            </p>
            <p>
              Vanaf vier personen, en er hoort eten bij: een hapjesplank naast je shaker, of een streetfoodplateau als je
              er langer voor gaat zitten. Wij zorgen voor de rest.
            </p>
          </PhotoText>
        </Reveal>

        <Reveal>
          <WorkshopOnLocation />
        </Reveal>

        <Reveal>
          <HoursAndAddress hours={hours} />
        </Reveal>
      </main>
      <Footer page="bar" hours={hours} />
    </>
  );
}
