/**
 * The bar's own details, in one place.
 *
 * These strings are the NAP (name, address, phone) that Google matches against
 * the Google Business Profile: the same spelling, the same punctuation, on
 * every page. They used to live in eight files and had already drifted — the
 * privacy page carried a different mailbox than the rest of the site.
 *
 * The homepage (index.html) is still a static file and cannot import this. Its
 * footer carries a hand-written copy; change one, change both.
 */

export const BEDRIJFSNAAM = 'The Old Fashioned';

export const STRAAT = 'Grotestraat 12';
export const POSTCODE = '7461 KG';
export const PLAATS = 'Rijssen';

/** One line, the way it is written everywhere else: footers, invoices, Google. */
export const ADRES = `${STRAAT}, ${POSTCODE} ${PLAATS}`;

export const EMAIL = 'Info@oldfashionedbar.nl';

/** Displayed the way a Dutch reader expects to see a landline from Rijssen. */
export const TELEFOON = '0548 51 98 04';
/** E.164 for the tel: href, so the number dials from abroad too. */
export const TELEFOON_HREF = 'tel:+31548519804';

export const INSTAGRAM = 'https://www.instagram.com/theoldfashioned.rijssen/';
export const FACEBOOK = 'https://www.facebook.com/theoldfashioned.rijssen/';

/** Opens the address in whatever maps app the visitor actually uses. */
export const ROUTE_URL =
  'https://www.google.com/maps/dir/?api=1&destination=' +
  encodeURIComponent(`${BEDRIJFSNAAM}, ${ADRES}`);

/**
 * Required on every commercial page that advertises alcohol
 * (Reclamecode voor Alcoholhoudende Dranken, art. 25).
 */
export const NIX18 = 'Geen 18 jaar, geen alcohol.';
