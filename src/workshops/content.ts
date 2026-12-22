import type { CarouselPhoto } from '../shared/components/Carousel';
import type { FaqItem } from '../shared/components/Faq';

export const PHOTOS: CarouselPhoto[] = [
  { src: '/OldImages/CocktailPour.jpg', alt: 'Bartender schenkt een cocktail uit een gouden shaker' },
  { src: '/OldImages/HighCocktail.jpg', alt: 'Cocktail met schuimlaag in een laag glas, geserveerd op een schoteltje' },
  { src: '/OldImages/pornstar-martini.jpg', alt: 'Pornstar Martini met passievrucht, een van de cocktails die je zelf maakt' },
  { src: '/OldImages/Rosalia.png', alt: 'Cocktail met munt geserveerd in een geribbeld wijnglas' },
  { src: '/OldImages/CocktailBloem.jpg', alt: 'Roze cocktail gegarneerd met een verse bloem', position: 'object-bottom' },
];

export const FAQS: FaqItem[] = [
  {
    question: 'Vanaf hoeveel personen?',
    answer:
      'In de bar beginnen we bij 4 personen en geldt er geen bovengrens. Op locatie werken we vanaf 15 personen.',
  },
  {
    question: 'Hoe ver van tevoren reserveren?',
    answer:
      'Drie dagen vooraf is genoeg. Workshops kunnen elke dag van de week, ook in het weekend.',
  },
  {
    question: 'Welke cocktails maak je?',
    answer:
      'Twee, en die kies je in overleg met de bartender. Denk aan een Pornstar Martini, een Amaretto Sour of een Mojito.',
  },
  {
    question: 'Kan het zonder alcohol?',
    answer:
      'Ja. Je werkt met dezelfde tools, dezelfde techniek en dezelfde garnering, alleen zonder sterke drank.',
  },
  {
    question: 'Hoe lang duurt een workshop?',
    answer:
      'Met Bites blijf je anderhalf tot twee uur. Met Streetfood erbij wordt het twee tot tweeënhalf uur.',
  },
  {
    question: 'Zijn er ook workshops op locatie?',
    answer:
      'Ja. Vanaf 15 personen komen we naar je toe: thuis, op kantoor of in een zaal. Op de pagina Op Locatie zet je het in een offerte.',
    cta: { href: '/locatie/#offerte', label: 'Naar Op Locatie' },
  },
];
