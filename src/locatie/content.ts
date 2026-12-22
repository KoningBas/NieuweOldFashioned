import type { CarouselPhoto } from '../shared/components/Carousel';
import type { FaqItem } from '../shared/components/Faq';

export const PHOTOS: CarouselPhoto[] = [
  { src: '/OldImages/CocktailPour.jpg', alt: 'Bartender schenkt een cocktail over uit een gouden shaker' },
  { src: '/OldImages/Kaart.png', alt: 'Gast bekijkt de cocktailkaart van The Old Fashioned' },
  { src: '/OldImages/Rosalia.png', alt: 'Cocktail met munt geserveerd in een geribbeld wijnglas' },
  { src: '/OldImages/CocktailTiki.jpg', alt: 'Groene tiki-cocktail in een gedecoreerd tikiglas' },
  { src: '/OldImages/CocktailBloem.jpg', alt: 'Roze cocktail gegarneerd met een verse bloem', position: 'object-bottom' },
];

export const FAQS: FaqItem[] = [
  {
    question: 'Hoe ver van tevoren boeken?',
    answer:
      'Een paar weken vooruit is veilig; zaterdagen zitten het eerst vol. Last minute kan tot 72 uur voor je evenement.',
  },
  {
    question: 'Wat is er inbegrepen?',
    answer:
      'Bartenders, bar, glaswerk, ijs, verse ingrediënten en garnering nemen wij mee. Je rekent per cocktail af, met een minimum van 50 cocktails per boeking. Het totaalbedrag staat vooraf in je offerte.',
  },
  {
    question: 'Voor hoeveel gasten?',
    answer:
      'Tot 200 gasten. Bij grote groepen zetten we extra bartenders in, zodat de rij kort blijft. Wel geldt een minimum van 50 cocktails, dus voor een klein gezelschap past een workshop beter.',
  },
  {
    question: 'Wat hebben jullie nodig?',
    answer:
      'Drie bij twee meter ruimte voor de bar, een stopcontact en toegang tot water. De rest komt met ons mee.',
  },
  {
    question: 'Ook alcoholvrije cocktails?',
    answer:
      'Ja. Vrijwel alles van de kaart schenken we ook alcoholvrij, met dezelfde verse ingrediënten en dezelfde presentatie. Geef bij je aanvraag door om hoeveel gasten het gaat.',
  },
  {
    question: 'Komen jullie ook buiten Rijssen?',
    answer:
      'Ja, door heel Overijssel, Gelderland en verder. Reiskosten staan vooraf in je offerte, niet achteraf op de rekening.',
  },
];
