// The invented contents of the example version. Every date hangs on today, and
// every amount and packing list comes out of the sums the app itself uses, so
// nothing here goes stale or contradicts its own lines.

import { prefillQuoteLines, type PrefillLine } from '../shared/lib/documents';
import { formatEuro, toDateOnly } from '../shared/lib/format';
import { documentTotals } from '../shared/lib/money';
import { buildPackingItems } from '../shared/lib/packing';
import { computeQuote } from '../shared/lib/quote';
import { STATUS_LABELS, type CanonicalStatus } from '../shared/lib/workflow';
import type {
  ActivityKind, Availability, BlockedDate, CocktailIngredient, CocktailMenuItem, PackingCategory, PackingList,
  PackingListItem, PackingTemplate, PackingTemplateItem, Perishability, Quote, QuoteActivity, QuoteDocStatus,
  QuoteLine, QuoteRequest, RequestCocktail, ScaleBasis, ServicePackage, ServiceSettings,
} from '../shared/types/db';

export type Row = Record<string, unknown>;
export type Tables = Record<string, readonly Row[]>;

/** Who is signed in. */
export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';

/** The same row keeps the same address after a reload. */
const KINDS = [
  'package', 'cocktail', 'ingredient', 'template', 'templateItem', 'request', 'quote', 'line', 'activity', 'list',
  'listItem', 'plan', 'day', 'block', 'other',
] as const;
const id = (kind: (typeof KINDS)[number], n: number) =>
  `00000000-0000-4000-8000-${String(KINDS.indexOf(kind) + 1).padStart(4, '0')}${String(n).padStart(8, '0')}`;

const BAR = 0;
const ON_LOCATION = 1;
const BITES = 2;
const STREETFOOD = 3;

const [PORNSTAR, NINETEEN85, AMARETTO, ESPRESSO, MULE] = [0, 1, 2, 3, 4];

const COCKTAILS: [name: string, description: string, category: string, featured: boolean, active: boolean][] = [
  ['Pornstar Martini', 'Wodka met mangosap, passievrucht en vanille, afgewerkt met een schuimige top.', 'klassiek', true, true],
  ['1985', 'Fruitige mix van wodka, passoa, aardbei en ananas met een vleugje vanille.', 'signature', true, true],
  ['Amaretto Sour', 'Amaretto met citroensap, suikersiroop en een romige schuimtop.', 'klassiek', false, true],
  ['Espresso Martini', 'Romige wodka-cocktail met verse espresso en koffielikeur.', 'klassiek', false, true],
  ['Garden Mule', 'Alcoholvrije mocktail met gember, munt en verse limoen.', 'mocktail', false, true],
  ['Smoked Negroni', 'Een verfijnde twist op de klassieker, licht gerookt voor extra diepte.', 'signature', false, false],
];

type Ingredient = [name: string, amount: number, unit: CocktailIngredient['unit'], category: PackingCategory, perishability: Perishability];
const RECIPES: Record<number, Ingredient[]> = {
  [PORNSTAR]: [
    ['Vodka', 45, 'ml', 'sterke_drank', 'houdbaar'], ['Mangosap', 70, 'ml', 'mixers', 'houdbaar'],
    ['Passievruchtpuree', 20, 'ml', 'vers', 'vers'], ['Eiwit / Foambitters', 20, 'ml', 'vers', 'vers'],
    ['Limoensap', 5, 'ml', 'vers', 'vers'], ['Vanille siroop', 5, 'ml', 'mixers', 'houdbaar'],
  ],
  [NINETEEN85]: [
    ['Vodka', 40, 'ml', 'sterke_drank', 'houdbaar'], ['Passoa', 20, 'ml', 'sterke_drank', 'houdbaar'],
    ['Aardbeipuree', 20, 'ml', 'vers', 'vers'], ['Vanille siroop', 5, 'ml', 'mixers', 'houdbaar'],
    ['Limoensap', 5, 'ml', 'vers', 'vers'], ['Grenadine', 5, 'ml', 'mixers', 'houdbaar'],
    ['Ananassap', 80, 'ml', 'mixers', 'houdbaar'],
  ],
  [AMARETTO]: [
    ['Amaretto', 60, 'ml', 'sterke_drank', 'houdbaar'], ['Citroensap', 45, 'ml', 'vers', 'vers'],
    ['Suikersiroop', 15, 'ml', 'mixers', 'houdbaar'], ['Eiwit / Foambitters', 20, 'ml', 'vers', 'vers'],
  ],
  [ESPRESSO]: [
    ['Vodka', 40, 'ml', 'sterke_drank', 'houdbaar'], ['Koffielikeur', 20, 'ml', 'sterke_drank', 'houdbaar'],
    ['Espresso', 30, 'ml', 'vers', 'vers'], ['Suikersiroop', 10, 'ml', 'mixers', 'houdbaar'],
  ],
  [MULE]: [
    ['Ginger beer', 150, 'ml', 'mixers', 'houdbaar'], ['Limoensap', 20, 'ml', 'vers', 'vers'],
    ['Munt', 4, 'g', 'vers', 'vers'],
  ],
};

type Kit = [name: string, category: PackingCategory, unit: string, basis: ScaleBasis, factor: number, perishability?: Perishability];
const WORKSHOP_KIT: Kit[] = [
  ['Shakersets', 'barmateriaal', 'st', 'per_guest', 0.5], ['Jiggers', 'barmateriaal', 'st', 'per_guest', 0.5],
  ['Werkglazen', 'glaswerk', 'st', 'per_guest', 2], ['IJsblokjes', 'ijs', 'kg', 'per_guest', 0.5, 'diepvries'],
  ['Servetten', 'verbruik', 'st', 'per_guest', 2], ['Schorten', 'verbruik', 'st', 'per_guest', 1],
];
const KITS: { name: string; pkg: number | null; items: Kit[] }[] = [
  {
    name: 'Basisuitrusting op locatie', pkg: null, items: [
      ['Mobiele bar', 'techniek', 'st', 'fixed', 1], ['Barverlichting', 'techniek', 'st', 'fixed', 1],
      ['Verlengsnoeren', 'techniek', 'st', 'fixed', 2], ['Koelboxen', 'barmateriaal', 'st', 'fixed', 2],
      ['Snijplank + mes', 'barmateriaal', 'st', 'fixed', 1], ['Bardoeken', 'verbruik', 'st', 'fixed', 6],
      ['Emmer', 'barmateriaal', 'st', 'fixed', 1], ['Sopje: afwasmiddel', 'verbruik', 'st', 'fixed', 1],
      ['Sponzen', 'verbruik', 'st', 'fixed', 3], ['Theedoeken', 'verbruik', 'st', 'fixed', 4],
      ['Handdoeken', 'verbruik', 'st', 'fixed', 2], ['Keukenrol', 'verbruik', 'rol', 'fixed', 2],
      ['Afvalzakken', 'verbruik', 'st', 'fixed', 10], ['Prullenbak', 'barmateriaal', 'st', 'fixed', 1],
      ['Handgel', 'verbruik', 'st', 'fixed', 1], ['Speedpourers', 'barmateriaal', 'st', 'fixed', 10],
      ['EHBO-koffer', 'barmateriaal', 'st', 'fixed', 1], ['Gereedschapskist', 'techniek', 'st', 'fixed', 1],
      ['Stekkerdozen', 'techniek', 'st', 'fixed', 2], ['Tape + tie-wraps', 'techniek', 'st', 'fixed', 1],
    ],
  },
  {
    name: 'Basislijst Bartending op Locatie', pkg: BAR, items: [
      ['Shakers', 'barmateriaal', 'st', 'fixed', 3], ['Jiggers', 'barmateriaal', 'st', 'fixed', 3],
      ['Barlepels', 'barmateriaal', 'st', 'fixed', 2], ['Strainers', 'barmateriaal', 'st', 'fixed', 3],
      ['Muddler', 'barmateriaal', 'st', 'fixed', 1], ['Highball glazen', 'glaswerk', 'st', 'per_guest', 1.5],
      ['Coupe glazen', 'glaswerk', 'st', 'per_guest', 0.75], ['IJsblokjes', 'ijs', 'kg', 'per_cocktail', 0.25, 'diepvries'],
      ['Rietjes', 'verbruik', 'st', 'per_cocktail', 1], ['Servetten', 'verbruik', 'st', 'per_guest', 1.5],
    ],
  },
  {
    name: 'Basislijst Workshop op Locatie', pkg: ON_LOCATION,
    items: [...WORKSHOP_KIT, ['Snijplanken', 'barmateriaal', 'st', 'fixed', 2], ['Werktafels', 'techniek', 'st', 'fixed', 2]],
  },
  { name: 'Basislijst Workshop in de Bar (Bites)', pkg: BITES, items: WORKSHOP_KIT },
  { name: 'Basislijst Workshop in de Bar (Streetfood)', pkg: STREETFOOD, items: WORKSHOP_KIT },
];

/** What was sent, and what the customer said. Days are days ago. */
interface QuoteSpec {
  made: number;
  sent?: number;
  answered?: number;
  status: QuoteDocStatus;
  extra?: Omit<PrefillLine, 'vat_rate' | 'sort_order'>[];
  /** Fewer cocktails than asked for. */
  cocktails?: number;
}

interface Spec {
  name: string;
  event: string;
  pkg: number;
  guests: number;
  cocktails: number;
  date: string;
  time: string;
  place: [city: string, postcode: string, address: string, km: number];
  status: CanonicalStatus;
  /** Days since the request came in. */
  age: number;
  wish?: string;
  note?: string;
  contact?: [age: number, kind: ActivityKind, body: string][];
  /** Oldest first; every next one is a new version. */
  quotes?: QuoteSpec[];
  plan?: Record<number, number>;
  packing?: { made: number; ticked: 'half' | 'all' | 'few'; own?: [name: string, quantity: number][] };
  /** Days ago; the packing list may be older than this. */
  replanned?: number;
}

/** Thursday, Friday and Saturday, as in the opening hours. */
const OPEN = [4, 5, 6];

export function buildTables(now: Date): Tables {
  const day = (offset: number) => toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  const weekday = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getDay();
  /** A time of day, some days ago. Never later than now. */
  const ago = (days: number, hour: number, minute = 0) => new Date(Math.min(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour, minute).getTime(),
    now.getTime() - 20 * 60_000,
  )).toISOString();

  const offsets = Array.from({ length: 200 }, (_, i) => i + 1);
  /** The first evenings from tomorrow on that the bar goes out. */
  const soon = offsets.filter((o) => OPEN.includes(weekday(o))).slice(0, 3);
  const firstThursday = offsets.find((o) => o > soon[2] && weekday(o) === 4)!;
  /** `dow` 0 is Thursday, 1 Friday, 2 Saturday, in a week after those evenings. */
  const later = (week: number, dow: number) => day(firstThursday + (week - 1) * 7 + dow);
  /** Evenings that have been, most recent first; yesterday is a story of its own. */
  const past = offsets.filter((o) => o > 1 && OPEN.includes(weekday(-o))).map((o) => ({ date: day(-o), ago: o }));

  const settings: ServiceSettings = {
    id: id('other', 1), business_name: 'The Old Fashioned', business_email: 'info@oldfashionedbar.nl',
    business_phone: '0548 51 98 04', business_address: 'Grotestraat 12, 7461 KG Rijssen',
    cocktail_price: 8.5, min_cocktails: 50, workshop_price_per_person: 32, travel_fee_near: 50, travel_fee_far: 75,
    travel_near_km_limit: 10, booking_notice_hours: 72, max_guests: 200, created_at: ago(400, 12),
    // Plainly not real: this is an example.
    kvk_number: '00000000', vat_number: 'NL000000000B00', iban: 'NL00 TEST 0000 0000 00',
    quote_valid_days: 14, invoice_due_days: 14, vat_rate: 21, nudge_new_days: 3, nudge_quote_days: 7,
  };

  const packages: ServicePackage[] = ([
    ['Bartending op Locatie', 'Professionele bartenders verzorgen een complete cocktailervaring op jouw feest of evenement. Keuze uit onze vaste kaart of een maatwerk cocktailmenu, inclusief alle ingrediënten en materialen.', 8.5, 'per_cocktail', 50, 'bartending', true],
    ['Workshop op Locatie', 'Leer onder begeleiding van onze bartender twee cocktails maken, inclusief shots en materialen. Wij komen naar jouw locatie toe.', 32, 'per_person', 15, 'workshop', true],
    ['Workshop in de Bar (Bites)', 'Cocktailworkshop in onze eigen bar: twee cocktails onder begeleiding, met bites erbij. Duurt 1,5 tot 2 uur.', 32, 'per_person', 4, 'workshop', false],
    ['Workshop in de Bar (Streetfood)', 'Cocktailworkshop in onze eigen bar: twee cocktails onder begeleiding, met streetfood erbij. Duurt 2 tot 2,5 uur.', 42, 'per_person', 4, 'workshop', false],
  ] as const).map(([package_name, description, price, price_unit, min_quantity, category, is_featured], i) => ({
    id: id('package', i + 1), package_name, description, price, price_unit, min_quantity, category, is_featured,
    is_active: true, created_at: ago(400 - i, 12),
  }));

  const cocktails: CocktailMenuItem[] = COCKTAILS.map(([name, description, category, is_featured, is_active], i) => ({
    id: id('cocktail', i + 1), name, description, category, is_featured, is_active, created_at: ago(300 - i, 12),
  }));
  let n = 0;
  const ingredients: CocktailIngredient[] = Object.entries(RECIPES).flatMap(([cocktail, rows]) =>
    rows.map(([name, amount, unit, category, perishability], i) => ({
      id: id('ingredient', n += 1), cocktail_id: cocktails[Number(cocktail)].id, name, amount, unit, category,
      perishability, pack_size: null, pack_unit: null, sort_order: i,
    })));

  const templates: PackingTemplate[] = KITS.map(({ name, pkg }, i) => ({
    id: id('template', i + 1), package_id: pkg === null ? null : packages[pkg].id, name, created_at: ago(300, 12),
  }));
  n = 0;
  const templateItems: PackingTemplateItem[] = KITS.flatMap(({ items }, t) =>
    items.map(([name, category, unit, scale_basis, scale_factor, perishability = 'houdbaar'], i) => ({
      id: id('templateItem', n += 1), template_id: templates[t].id, name, category, perishability, unit, scale_basis,
      scale_factor, sort_order: (t === 0 ? 50 : 10) + i,
    })));

  const RIJSSEN: Spec['place'] = ['Rijssen', '7461 KG', '', 0];
  const specs: Spec[] = [
    {
      name: 'Marieke de Vries', event: 'Bedrijfsborrel', pkg: BAR, guests: 80, cocktails: 200, date: day(0), time: '20:00',
      place: ['Rijssen', '7461 ZZ', 'Voorbeeldstraat 1', 3], status: 'booked', age: 24,
      wish: 'Graag twee alcoholvrije opties.', note: 'Achterom laden en lossen, poort is open vanaf 17:00.',
      contact: [
        [22, 'call', 'Datum en aantal gasten doorgenomen. Belt terug over de cocktailkeuze.'],
        [6, 'whatsapp', 'Plattegrond van de zaal gekregen. Stroom zit naast het podium.'],
      ],
      quotes: [{ made: 21, sent: 21, answered: 17, status: 'accepted' }],
      plan: { [PORNSTAR]: 70, [NINETEEN85]: 60, [AMARETTO]: 40, [MULE]: 30 }, replanned: 5,
      packing: { made: 3, ticked: 'half', own: [['Bordje met cocktailkaart', 2], ['Fooienpot', 1]] },
    },
    {
      name: 'Tom Hendriks-van der Woudenberg', event: 'Personeelsfeest', pkg: BAR, guests: 60, cocktails: 150, date: day(soon[0]),
      time: '18:00', place: ['Almelo', '7607 ZZ', 'Proefplein 8', 18], status: 'booked', age: 19,
      contact: [[15, 'email', 'Bevestiging gestuurd met de tijden voor opbouw en afbouw.']],
      quotes: [{ made: 18, sent: 17, answered: 12, status: 'accepted' }],
      plan: { [PORNSTAR]: 75, [ESPRESSO]: 75 }, replanned: 10,
    },
    {
      name: 'Jeroen Bakker', event: 'Bruiloft', pkg: BAR, guests: 120, cocktails: 300, date: day(soon[1]), time: '20:00',
      place: ['Holten', '7451 ZZ', 'Testweg 22', 9], status: 'paid', age: 58, note: 'Vooraf betaald. Bruidspaar komt om 19:30 proeven.',
      contact: [[50, 'call', 'Drie cocktails gekozen, een vierde volgt nog.'], [1, 'call', 'Toch ook Espresso Martini erbij, 60 stuks.']],
      quotes: [{
        made: 55, sent: 55, answered: 48, status: 'accepted',
        extra: [{ description: 'Extra bartender', quantity: 5, unit: 'uur', unit_price_incl: 37.5 }],
      }],
      plan: { [PORNSTAR]: 90, [NINETEEN85]: 80, [AMARETTO]: 70, [ESPRESSO]: 60 }, replanned: 1,
      packing: { made: 6, ticked: 'few' },
    },
    {
      name: 'Iris Smit', event: 'Workshop in de bar', pkg: BITES, guests: 8, cocktails: 16, date: day(soon[2]), time: '19:00',
      place: RIJSSEN, status: 'new', age: 0, wish: 'Eén van ons eet vegetarisch.',
    },
    {
      name: 'Kim Schuurman', event: 'Workshop in de bar', pkg: STREETFOOD, guests: 10, cocktails: 20, date: later(2, 2), time: '18:30',
      place: RIJSSEN, status: 'booked', age: 8,
      quotes: [{ made: 6, sent: 6, answered: 2, status: 'accepted' }],
    },
    {
      name: 'Sanne Visser', event: 'Verjaardag', pkg: BAR, guests: 35, cocktails: 90, date: later(2, 0), time: '19:30',
      place: ['Nijverdal', '7442 ZZ', 'Voorbeeldlaan 14', 12], status: 'quoted', age: 13,
      wish: 'De tuin is via het achterpad bereikbaar.',
      contact: [[11, 'call', 'Wil graag een vast bedrag. Offerte beloofd.']],
      quotes: [{ made: 10, sent: 10, status: 'sent' }],
    },
    {
      name: 'Lars de Boer', event: 'Bedrijfsfeest', pkg: BAR, guests: 95, cocktails: 240, date: later(3, 1), time: '17:30',
      place: ['Enschede', '7511 ZZ', 'Proefstraat 60', 38], status: 'reviewed', age: 2,
      note: 'Vaste klant, vorig jaar ook geweest.',
      contact: [[1, 'call', 'Wil 40 cocktails zonder alcohol. Offerte gaat morgen de deur uit.']],
      quotes: [{
        made: 1, status: 'draft', cocktails: 200,
        extra: [
          { description: 'Mocktails zonder alcohol', quantity: 40, unit: 'cocktails', unit_price_incl: 6.5 },
          { description: 'Korting vaste klant', quantity: 1, unit: 'st', unit_price_incl: -75 },
        ],
      }],
      plan: { [PORNSTAR]: 80, [NINETEEN85]: 60, [MULE]: 40 }, replanned: 1,
    },
    {
      name: 'Fleur Jansen', event: 'Vrijgezellenfeest', pkg: ON_LOCATION, guests: 16, cocktails: 32, date: later(3, 2), time: '15:00',
      place: ['Wierden', '7642 ZZ', 'Testlaan 5', 11], status: 'new', age: 5, wish: 'Het is een verrassing, dus liever niet bellen na 18:00.',
    },
    {
      name: 'Bas Mulder', event: 'Jubileum', pkg: BAR, guests: 70, cocktails: 175, date: later(5, 1), time: '20:30',
      place: ['Deventer', '7411 ZZ', '', 28], status: 'new', age: 1,
      wish: 'Kunnen jullie ook een bar meenemen? Onze zaal heeft geen eigen bar, wel stroom en water.',
    },
    {
      name: 'Noor Willems', event: 'Bruiloft', pkg: BAR, guests: 140, cocktails: 350, date: later(8, 2), time: '20:00',
      place: ['Ommen', '7731 ZZ', 'Voorbeelddijk 3', 31], status: 'quoted', age: 16,
      contact: [[4, 'email', 'Vindt 350 cocktails te veel. Nieuwe offerte met 280 gevraagd.']],
      quotes: [
        { made: 14, sent: 14, answered: 4, status: 'declined' },
        { made: 3, sent: 3, status: 'sent', cocktails: 280 },
      ],
    },
    {
      name: 'Eva Meijer', event: 'Verjaardag', pkg: BAR, guests: 40, cocktails: 100, date: later(4, 0), time: '20:00',
      place: ['Zwolle', '8011 ZZ', '', 45], status: 'declined', age: 27,
      contact: [[18, 'call', 'Kiest voor een feest zonder bar.']],
      quotes: [{ made: 25, sent: 25, answered: 18, status: 'declined' }],
    },
    {
      name: 'Daan Bos', event: 'Jubileum', pkg: BAR, guests: 50, cocktails: 125, date: later(6, 1), time: '20:00',
      place: ['Hengelo', '7551 ZZ', 'Testplein 11', 22], status: 'cancelled', age: 33,
      contact: [[7, 'email', 'Feest gaat niet door. Wil volgend jaar opnieuw kijken.']],
      quotes: [{ made: 32, sent: 31, answered: 26, status: 'accepted' }],
    },
    {
      name: 'Emma Peters', event: 'Bruiloft', pkg: BAR, guests: 110, cocktails: 280, date: day(-1), time: '20:00',
      place: ['Goor', '7471 ZZ', 'Proefweg 7', 15], status: 'completed', age: 70, note: 'Koelbox staat nog bij de locatie.',
      quotes: [{ made: 68, sent: 67, answered: 60, status: 'accepted' }],
      plan: { [PORNSTAR]: 120, [NINETEEN85]: 90, [AMARETTO]: 70 }, replanned: 9, packing: { made: 4, ticked: 'all' },
    },
    {
      name: 'Ruben Kok', event: 'Bedrijfsborrel', pkg: BAR, guests: 45, cocktails: 110, date: past[2].date, time: '17:00',
      place: ['Borne', '7621 ZZ', 'Voorbeeldkade 2', 24], status: 'invoiced', age: past[2].ago + 41,
      quotes: [{ made: past[2].ago + 40, sent: past[2].ago + 40, answered: past[2].ago + 33, status: 'accepted' }],
      plan: { [PORNSTAR]: 60, [AMARETTO]: 50 }, replanned: past[2].ago + 9, packing: { made: past[2].ago + 2, ticked: 'all' },
    },
    {
      name: 'Niels Vos', event: 'Housewarming', pkg: BAR, guests: 25, cocktails: 60, date: past[7].date, time: '20:00',
      place: ['Raalte', '8101 ZZ', 'Teststraat 9', 27], status: 'paid', age: past[7].ago + 30,
      contact: [[past[7].ago - 1, 'whatsapp', 'Bedankje gekregen, gasten waren enthousiast.']],
      quotes: [{ made: past[7].ago + 29, sent: past[7].ago + 28, answered: past[7].ago + 21, status: 'accepted' }],
    },
    {
      name: 'Anouk Dijkstra', event: 'Bruiloft', pkg: BAR, guests: 130, cocktails: 320, date: past[14].date, time: '19:00',
      place: ['Markelo', '7475 ZZ', 'Proefdijk 40', 14], status: 'paid', age: past[14].ago + 62,
      quotes: [{ made: past[14].ago + 60, sent: past[14].ago + 60, answered: past[14].ago + 52, status: 'accepted' }],
    },
    {
      name: 'Joris Wessels', event: 'Workshop in de bar', pkg: STREETFOOD, guests: 12, cocktails: 24, date: past[21].date, time: '18:00',
      place: RIJSSEN, status: 'paid', age: past[21].ago + 17,
      quotes: [{ made: past[21].ago + 15, sent: past[21].ago + 15, answered: past[21].ago + 11, status: 'accepted' }],
    },
  ];

  const requests: QuoteRequest[] = specs.map((s, i) => {
    const pkg = packages[s.pkg];
    const workshopInBar = s.pkg === BITES || s.pkg === STREETFOOD;
    const [event_city, event_postcode, event_address, distance_km] = s.place;
    return {
      id: id('request', i + 1), full_name: s.name,
      email: `${s.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, phone: `06 0000 00${String(i + 1).padStart(2, '0')}`,
      event_type: s.event, guest_count: s.guests, cocktail_count: s.cocktails, package_id: pkg.id,
      event_date: s.date, event_time: `${s.time}:00`, event_city, event_postcode, distance_km,
      estimated_total: workshopInBar
        ? s.guests * pkg.price
        : computeQuote(pkg, settings, { cocktailCount: s.cocktails, guestCount: s.guests, distanceKm: distance_km }).total,
      status: s.status, special_requests: s.wish ?? null, created_at: ago(s.age, 9, 10 + i),
      source: workshopInBar ? 'workshop_bar' : s.pkg === ON_LOCATION ? 'wizard_workshop_locatie' : 'wizard_locatie',
      event_address, arrangement: s.pkg === BITES ? 'Bites' : s.pkg === STREETFOOD ? 'Streetfood' : null,
      internal_notes: s.note ?? null, cocktails_updated_at: s.replanned === undefined ? null : ago(s.replanned, 16),
    };
  });

  const activity: QuoteActivity[] = [];
  const log = (request: QuoteRequest, created_at: string, body: string, kind: ActivityKind = 'system') => {
    activity.push({ id: id('activity', activity.length + 1), request_id: request.id, kind, body, created_at });
  };
  const moved = (from: CanonicalStatus, to: CanonicalStatus) => `Status gewijzigd: ${STATUS_LABELS[from]} → ${STATUS_LABELS[to]}`;

  // Numbered in the order they were made, starting over every year.
  const numbers = new Map<QuoteSpec[], string>();
  const perYear = new Map<number, number>();
  for (const { quotes } of [...specs].sort((a, b) => (b.quotes?.[0].made ?? 0) - (a.quotes?.[0].made ?? 0))) {
    if (!quotes) continue;
    const year = new Date(ago(quotes[0].made, 10)).getFullYear();
    perYear.set(year, (perYear.get(year) ?? 0) + 1);
    numbers.set(quotes, `OF-${year}-${String(perYear.get(year)).padStart(3, '0')}`);
  }

  const quotes: Quote[] = [];
  const lines: QuoteLine[] = [];
  const plans: RequestCocktail[] = [];
  const lists: PackingList[] = [];
  const listItems: PackingListItem[] = [];

  specs.forEach((s, i) => {
    const request = requests[i];
    log(request, request.created_at, 'Aanvraag ontvangen via de website');
    if (s.status !== 'new') log(request, ago(Math.max(s.age - 1, 0), 11), moved('new', 'reviewed'));
    s.contact?.forEach(([age, kind, body]) => log(request, ago(age, 14, 30), body, kind));

    s.quotes?.forEach((q, version) => {
      const number = numbers.get(s.quotes!)!;
      const drafts = [
        ...prefillQuoteLines({ ...request, cocktail_count: q.cocktails ?? s.cocktails }, packages[s.pkg], settings),
        ...(q.extra ?? []).map((line) => ({ ...line, vat_rate: settings.vat_rate })),
      ];
      const quote: Quote = {
        id: id('quote', quotes.length + 1), request_id: request.id, quote_number: number, version: version + 1,
        status: q.status, valid_until: day(settings.quote_valid_days - q.made), total_incl: documentTotals(drafts).totalIncl,
        notes: null, sent_at: q.sent === undefined ? null : ago(q.sent, 13),
        accepted_at: q.status === 'accepted' ? ago(q.answered!, 15) : null, created_at: ago(q.made, 12),
      };
      quotes.push(quote);
      drafts.forEach((line, sort_order) => {
        lines.push({ ...line, id: id('line', lines.length + 1), quote_id: quote.id, sort_order });
      });

      log(request, ago(q.made, 12), version === 0 ? `Offerte ${number} aangemaakt` : `Nieuwe versie van offerte ${number} (v${version + 1})`);
      if (q.sent !== undefined) {
        // Word for word what the app writes: it reads the amount back from here.
        log(request, ago(q.sent, 13), `Offerte ${number} gemarkeerd als verstuurd (${formatEuro(quote.total_incl)})`);
        if (version === 0) log(request, ago(q.sent, 13, 1), moved('reviewed', 'quoted'));
      }
      if (q.answered !== undefined) {
        log(request, ago(q.answered, 15), q.status === 'accepted' ? `Klant akkoord met offerte ${number}` : `Klant heeft offerte ${number} afgewezen`);
        if (q.status === 'accepted') log(request, ago(q.answered, 15, 1), moved('quoted', 'booked'));
      }
    });
    if (s.status === 'declined') log(request, ago(18, 15, 1), moved('quoted', 'declined'));
    if (s.status === 'cancelled') log(request, ago(7, 14, 40), moved('booked', 'cancelled'));

    const chosen = Object.entries(s.plan ?? {}).map(([cocktail, planned_count]) => ({
      id: id('plan', 0), request_id: request.id, cocktail_id: cocktails[Number(cocktail)].id, planned_count,
    }));
    chosen.forEach((row) => plans.push({ ...row, id: id('plan', plans.length + 1) }));

    if (!s.packing) return;
    const { made, ticked, own = [] } = s.packing;
    const kit = templateItems.filter((item) => item.template_id === templates[0].id
      || templates.find((t) => t.id === item.template_id)!.package_id === request.package_id);
    const items = buildPackingItems(kit, chosen, ingredients, s.guests, s.cocktails);
    const list: PackingList = {
      id: id('list', lists.length + 1), request_id: request.id, notes: null, generated_at: ago(made, 10), created_at: ago(made, 10),
    };
    lists.push(list);
    const inTheVan: PackingCategory[] = {
      half: ['sterke_drank', 'mixers', 'glaswerk', 'techniek'] as PackingCategory[], few: ['techniek'] as PackingCategory[], all: [],
    }[ticked];
    items.forEach((item, sort_order) => listItems.push({
      ...item, id: id('listItem', listItems.length + 1), list_id: list.id, sort_order,
      is_checked: ticked === 'all' || inTheVan.includes(item.category),
    }));
    own.forEach(([name, quantity], k) => listItems.push({
      id: id('listItem', listItems.length + 1), list_id: list.id, name, category: 'barmateriaal', perishability: 'houdbaar',
      quantity, unit: 'st', is_checked: k === 0, origin: 'manual', sort_order: items.length + k,
    }));
    log(request, ago(made, 10), `Paklijst gemaakt (${items.length} regels)`);
  });

  // What came after the evening itself, or before it for who paid in advance.
  const after = (name: string, steps: [age: number, from: CanonicalStatus, to: CanonicalStatus][]) => {
    const request = requests.find((r) => r.full_name === name)!;
    for (const [age, from, to] of steps) log(request, ago(age, 11, 5), moved(from, to));
  };
  after('Emma Peters', [[0, 'booked', 'completed']]);
  after('Ruben Kok', [[past[2].ago - 1, 'booked', 'completed'], [past[2].ago - 1, 'completed', 'invoiced']]);
  after('Jeroen Bakker', [[30, 'booked', 'invoiced'], [21, 'invoiced', 'paid']]);
  for (const [name, on] of [['Niels Vos', past[7].ago], ['Anouk Dijkstra', past[14].ago], ['Joris Wessels', past[21].ago]] as const) {
    after(name, [[on - 1, 'booked', 'completed'], [on - 2, 'completed', 'invoiced'], [Math.max(on - 9, 0), 'invoiced', 'paid']]);
  }

  const availability: Availability[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    id: id('day', d + 1), weekday: d, is_available: OPEN.includes(d), start_time: '18:00:00', end_time: '23:00:00',
  }));
  const blocked: BlockedDate[] = [
    [later(1, 0), 'Vakantie'], [later(1, 1), 'Vakantie'], [later(1, 2), 'Vakantie'], [later(4, 2), null], [past[4].date, 'Onderhoud koeling'],
  ].map(([blocked_date, reason], i) => ({ id: id('block', i + 1), blocked_date: blocked_date!, reason, created_at: ago(30, 12) }));

  const tables = {
    admin_users: [{ id: id('other', 2), user_id: DEMO_USER_ID, created_at: ago(400, 12) }],
    service_settings: [settings],
    service_packages: packages,
    cocktail_menu: cocktails,
    cocktail_ingredients: ingredients,
    packing_templates: templates,
    packing_template_items: templateItems,
    quote_requests: requests,
    quote_activity: activity,
    quotes,
    quote_lines: lines,
    request_cocktails: plans,
    packing_lists: lists,
    packing_list_items: listItems,
    availability,
    blocked_dates: blocked,
    public_confirmed_event_dates: requests
      .filter((r) => ['booked', 'completed', 'invoiced', 'paid'].includes(r.status))
      .map(({ event_date }) => ({ event_date })),
  };
  return tables as unknown as Tables;
}
