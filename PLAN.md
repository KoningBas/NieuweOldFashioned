# The Old Fashioned frontend: plan en voortgang

> **Voor uitvoerende agents:** superpowers:subagent-driven-development. Stappen gebruiken `- [ ]`. Lees alleen jouw taak plus "Vaste regels", "Tokens" en "Designregels".

**Doel:** de website foutloos en consistent maken zonder redesign, en `/admin/` ombouwen tot een installeerbare webapp die prettig werkt op telefoon, tablet en desktop.

**Aanpak:** één tokenset (`src/styles/tokens.css` + `tailwind.preset.js`) voedt twee CSS-builds: `site.css` en `app.css`. De website krijgt gedeelde componenten in `src/shared/`. De app krijgt een kleine componentenset in `src/admin/ui/` en houdt alle bestaande routes, API-aanroepen en regels in `src/shared/lib`.

**Stack:** Vite 8 MPA, React 19, TypeScript 6, Tailwind 3.4 (gebouwd), Supabase-js 2, react-router 7, vitest 4.

**Opdracht (spec):** het verzoek van de eigenaar, samengevat in "Vaste regels". Besluiten staan in `BESLISSINGEN.md`.

## Voortgang

| Taak | Status |
|---|---|
| T1 Fundament: tokens, CSS-build, lint | klaar |
| S1 Website: gedeelde componenten, homepage | klaar |
| S2 Website: offerteaanvraag | klaar |
| S3 Website: workshops, privacy, restfouten | klaar |
| A1 App: basis, navigatie, installatie, Vandaag | klaar |
| A2 App: aanvragen en detail | klaar |
| A3 App: agenda en inpakken | klaar |
| A4 App: beheerschermen, print, inloggen | klaar |
| T2 Opruimen en documentatie | klaar |
| C1 Onafhankelijke controle | klaar, drie rondes |

## Fase 1 in het kort

**Website:** `index.html`, `locatie/`, `workshops/`, `privacy/`, `src/{locatie,workshops,privacy}`, `src/shared/components`.
**App:** `admin/index.html`, `src/admin`. **Gedeeld:** `src/shared/lib`, `src/shared/types`.
**API:** Supabase REST en Auth. Bezoekers lezen pakketten, tijden, geblokkeerde dagen, instellingen en bezette datums, en schrijven alleen `quote_requests` met status `new`. Beheer leest en schrijft alles achter `is_admin()`.

**Gebruiker van de app:** de eigenaar/barman. Dagelijks: nieuwe aanvraag bekijken en bellen of mailen, offerte maken en opvolgen, agenda bekijken en dagen blokkeren, cocktails verdelen, en naast de bus de paklijst afvinken met één hand op de telefoon. Af en toe: pakketten, cocktailkaart, openingstijden, instellingen.

**Antwoord op de zeven opgevallen punten**
1. Headerknop: pil (`rounded-full`), hero-knoppen 7 px. Klopt.
2. Titels: secties met één kolom zijn gecentreerd, behalve "Vraag direct een offerte aan". Tekst-naast-foto is terecht links.
3. Footerlinks: `#8A7A6A` op `#0D0D0D` = 4,69:1, contactlinks goud 7,03:1. Leesbaar volgens de norm, wel zwak en inconsistent.
4. Stapnamen staan alleen vanaf 768 px. Het workshopformulier heeft helemaal geen stappen.
5. Pakketten verschijnen wél als de database antwoordt. Bij een trage verbinding staat er even "laden". **Bij een fout of lege lijst blijft "laden" voor altijd staan**, zonder uitleg of herkansing.
6. Console: Tailwind-CDN-waarschuwing op elke pagina en `Unrecognized feature: 'interest-cohort'` uit `vercel.json`.
7. `Info@` staat in `contact.ts` en `index.html` (en in de database, zie open punten).

## Foutenlijst website

Prioriteit: 1 = blokkeert of misleidt een bezoeker, 2 = toegankelijkheid of duidelijke inconsistentie, 3 = afwerking.

| # | Pagina | Probleem | Oplossing | P | Taak |
|---|---|---|---|---|---|
| W1 | locatie | Mislukt of leeg laden van pakketten blijft "laden" | Vier statussen: laden, fout met "Opnieuw proberen", leeg, gevuld | 1 | S2 |
| W2 | locatie | Mislukt laden van beschikbaarheid: kalender dood, knop uit, geen uitleg | Foutmelding met herkansing en mail/telefoon | 1 | S2 |
| W3 | alle | Tailwind-CDN: consolewaarschuwing, trage eerste weergave, valt weg als CDN weg is | CSS bouwen | 1 | T1 |
| W4 | alle | `interest-cohort`-waarschuwing | Uit `vercel.json` halen | 2 | T1 |
| W5 | home | supabase-js via esm.sh met vaste sleutel in de pagina | Zelfde client als de andere pagina's | 2 | S1 |
| W6 | alle | Headerknop pil, andere knoppen 7 px; "Terug" heeft een derde stijl | Eén `Button` (primair/ghost), radius `control` | 2 | S1–S3 |
| W7 | alle | Boek Workshop / Boek een workshop / Reserveer een workshop | Actie heet overal "Reserveer een workshop" (header kort: "Reserveer"), "Vraag een offerte aan" (kort: "Offerte") | 2 | S1 |
| W8 | locatie | Titel offertesectie links | Centreren zoals de andere éénkolomssecties | 3 | S2 |
| W9 | alle | Footerlinks zwakker en anders dan contactlinks; footertekst twee groottes; homefooter wijkt af | Eén `Footer`: alle links `prose`, hover `gold-light` | 2 | S1 |
| W10 | locatie | Stapnamen ontbreken op mobiel | `StepIndicator` met naam op elke breedte en "Stap 2 van 4" voor schermlezers | 2 | S2 |
| W11 | workshops | Geen stappen zichtbaar | Zelfde `StepIndicator` | 2 | S3 |
| W12 | alle | `Info@…` | `info@…`, ook in mailto | 3 | T1 |
| W13 | alle, 768 px | Tweekolomssecties en formulieren te smal: koppen breken per woord, kalenderdagen 30 px | Twee kolommen pas vanaf 1024 px | 2 | S1, S2, S3 |
| W14 | alle, 768 px | Merknaam in header over twee regels | `whitespace-nowrap`, menuknop tot 1024 px als het niet past | 2 | S1 |
| W15 | home, 768 px | Eén knop over de volle breedte | Natuurlijke breedte zoals de andere | 3 | S1 |
| W16 | formulieren | Knop uit zonder uitleg; foutieve invoer niet benoemd | Knop blijft aan; bij klik foutmelding per veld en focus op het eerste foute veld | 1 | S2, S3 |
| W17 | formulieren | Nieuwe stap krijgt geen focus | Focus op de staptitel | 2 | S2, S3 |
| W18 | formulieren | Kalender begint op zondag; dagen 40 px | Maandag eerst (Home/End mee), 44 px | 2 | S2 |
| W19 | formulieren | Veldrand 1,49:1 | Token `field` (≥ 3:1) | 2 | T1, S2, S3 |
| W20 | alle | `muted` haalt 4,41:1 op panelen en 3,52:1 op het bruine vlak | `muted` wordt `#A89985` | 2 | T1 |
| W21 | alle | Focusring op home `gold`, elders `gold-light`, één `ring-offset-background` dat niet bestaat | Overal `gold-light`, 2 px, offset 2 px | 2 | S1–S3 |
| W22 | home | Inhoud wacht op `.visible` | Zichtbaar zonder JS; reveal is extra | 2 | S1 |
| W23 | alle React-pagina's | Zonder JS een zwarte pagina | Publieke pagina's voorgerenderd bij de build | 2 | S1 |
| W24 | alle | Hero, About, Sfeer, Faq, Footer bestaan dubbel met kleine verschillen | Naar `src/shared/components` | 2 | S1, S3 |
| W25 | privacy | Eigen kleuren en knopstijl; tekst noemt een CDN die verdwijnt | Tokens en `Button`; zinsdeel "net als de CDN die de opmaak laadt" weg | 2 | S3 |
| W26 | locatie | Maximum aantal gasten uit de instellingen wordt niet gecontroleerd | Melding met maximum en contactoptie | 2 | S2 |
| W27 | home | Jaartal vast op 2026 | Huidig jaar | 3 | S1 |
| W28 | locatie | `#offerte` verdwijnt deels onder de header | `scroll-mt-24` zoals `#reserveren` | 3 | S2 |
| W30 | locatie, workshops | `border-white/8` bestaat niet, dus footer en FAQ krijgen een felle standaardrand | Footerlijn `line` zoals op home, FAQ-rand `field` (bedienbaar) | 3 | S1 |
| W31 | locatie | Workshop op locatie slaat cocktails *per persoon* op als totaal; de paklijst rekent daardoor met 2 in plaats van 2 × gasten | Bij `per_person` gasten × per persoon versturen, zoals het workshopformulier al doet | 1 | S2 |
| W32 | formulieren | Bevestiging na versturen krijgt geen focus en wordt niet voorgelezen | Focus op de bevestigingstitel | 2 | S2, S3 |
| W33 | formulieren | Hoekrondingen (0,75 en 1 rem) en hulpteksten (wit, muted) lopen door elkaar | Radius `card` en `field`; hulptekst `prose` | 3 | S2, S3 |
| W34 | home, locatie, workshops | Headerlinks over de herofoto halen op lichte plekken 2,2:1 | Lichte schaduw achter de header zolang die op de foto ligt | 2 | S3 |
| W35 | home, 1024–1279 px | Tekst loopt over het lichte overhemd op de foto (2,8:1) | Tekstkolom smaller op die breedte | 2 | S3 |
| W29 | teksten | Streepjes als zinsverbinder, spel- en leesfouten | Alleen fouten herstellen, toon blijft | 3 | S1–S3 |
| W36 | home | Kop en intro van "Cocktails met vakmanschap" hebben eigen maten: kop 36,5 / 41,5 / 59,5 px en intro 19,2 / 21,6 / 21,6 px op 375 / 768 / 1440 | Zelfde `SectionHeading` als de andere secties: kop 36 / 57,6 / 57,6 px, intro 19,2 / 24 / 24 px, kolom 691 in plaats van 806 px | 3 | C1 |
| W37 | workshops | Labels en invoer vanaf 768 px 19,2 px, in de offerteaanvraag 21,6 px; prijs en duur op de keuzekaart 14,4 px (telefoon) en 16,8 px, onder de kleinste maat of anders dan de pakketkaart | Zelfde `FormField`: 21,6 px; prijs en duur 16,8 en 19,2 px. De naam op de keuzekaart blijft 21,6 px | 3 | C1 |
| W38 | workshops | Knop heet "Volgende", in de offerteaanvraag "Verder" | Overal "Verder" | 3 | C1 |
| W39 | formulieren | Vrije dagen in de kalender verschillen alleen in kleur en de legenda noemt ze niet | Vrije dag krijgt een cirkel, legenda begint met "Omcirkeld is vrij." | 2 | C1 |
| W40 | workshops, telefoon | Los datumveld van de browser: gesloten dagen zijn te kiezen en geven pas daarna een fout | Zelfde kalender als op de andere breedtes | 2 | C1 |
| W41 | home, locatie, workshops | Alt-teksten kloppen niet met de foto (geen etagère, geen hoog glas) of zijn fout gespeld ("geshaked", "vuur-garnering") | Beschrijven wat er staat | 2 | C1 |
| W42 | privacy | Titel van 42,2 px loopt op 320 en 375 px uit de kolom (347 px breed in 272 en 327 px) en valt op 320 px deels buiten beeld; eigen maten net naast de schaal | Titel 36 px onder 414 px, daarna 43,2 en 57,6 px; tekst 21,6 px, tussenkoppen 24 en 28,8 px. Lengte blijft bij de oude: 5299 / 4000 / 4411 px werd 5399 / 4063 / 4438 px op 375 / 768 / 1440 | 3 | C1 |
| W43 | locatie, workshops, tot 1024 px | Menu blijft open over het formulier na een tik op de gouden knop in de header | Die knop sluit het menu; de volgende Tab komt in het formulier | 1 | C1 |
| W44 | locatie, workshops | Stippen onder de fotostrook 2,19:1 | `field`: 3,75:1 | 2 | C1 |
| W45 | workshops, 320 px | Regel boven de titel in de hero haalt op de lichtste plek 4,30:1 | Onder 375 px een extra strakke schaduw: 4,72:1 | 2 | C1 |
| W46 | home, locatie, workshops, onder 375 px | Naam in de header 15 px, onder de kleinste maat | `text-sm`: 16,8 px. Van 375 tot 640 px blijft hij 18,2 px | 3 | C1 |

Elk zichtbaar verschil met de nulmeting hoort bij een nummer hierboven. Komma's en punten in plaats van streepjes vallen onder W29, gelijke knopnamen onder W7, de naam van 24 naar 21,6 px op 768 px onder W14. De fototegels op home hebben hun schaduw en labelmaat (16,3 en 18,2 px) van de oude site.

## Tokens

Eén set voor website en app. Kleuren zijn CSS-variabelen (RGB-triplets) zodat `bg-gold/15` blijft werken. De website is altijd donker; de app kent donker (standaard), licht en automatisch.

| Token | Donker | Licht (app) | Rol | Contrast donker op surface / elevated |
|---|---|---|---|---|
| `surface` | `#0D0D0D` | `#F3EEE5` | achtergrond | n.v.t. |
| `surface-elevated` | `#1A1410` | `#FFFEFC` | kaart, paneel | n.v.t. |
| `surface-raised` | `#241C15` | `#ECE5DA` | hover, menu, actieve rij | n.v.t. |
| `surface-warm` | `#3A2410` | – | bruine homesectie | n.v.t. |
| `ink` | `#F4EFE7` (app), `#FFFFFF` (site) | `#201A12` | koppen, belangrijkste tekst | 17,0 / 15,9 |
| `prose` | `#C4B7A6` | `#4A4032` | lopende tekst, links in footer | 9,9 / 9,3 |
| `muted` | `#A89985` (was `#8A7A6A`) | `#6B5F4F` | bijzaak | 7,0 / 6,6 |
| `gold` | `#C8922A` | `#8A6114` | hoofdactie, huidige keuze | 7,0 / 6,6 |
| `gold-light` | `#E8B86D` | `#7A5514` | tekstaccent, focusring | 10,7 / 10,0 |
| `gold-dark` | `#A57520` | `#6B4A0F` | ingedrukt; nooit tekst | 4,8 / 4,5 |
| `gold-shine` | `#F0C060` | – | glans in de knopgradient van de site | n.v.t. |
| `on-gold` | `#0D0D0D` | `#FFFEFC` | tekst op goud | 7,0 op goud |
| `line` | `#2A231C` | `#E1D7C7` | scheidingslijn, puur visueel | n.v.t. |
| `field` | `#7D6B57` | `#857660` | rand van veld of bedienbaar element | 3,8 / 3,5 |
| `ok` | `#6FC795` | `#176E45` | gelukt, geboekt | ≥ 8 |
| `danger` | `#E8877A` | `#B03A3A` | fout, verwijderen | 7,6 / 7,1 |
| `info` | `#7DB2EB` | `#2A659A` | nieuwe aanvraag | ≥ 8 |

Goud als tekst op `surface-raised` gebruikt altijd `gold-light` (licht: `gold` haalt daar 4,42:1). `white` blijft op de site wit; in de app wordt `white` vervangen door `ink`. Voor de site zijn `white` en `black` tokens (`--c-white`, `--c-black`): wit voor tekst en, doorzichtig, voor dunne randen; zwart voor schaduw en de verdonkering van foto's. In de app keurt `check-tokens` ze af.

- **Typografie site:** Bodoni Moda koppen, Cormorant Garamond tekst, `html` 120%, bestaande Tailwind-schaal. Niets onder `text-sm`, behalve `label` (0,85rem, vanaf 768 of 1024 px `label-lg` 0,95rem) voor de regel boven een titel en het label op een foto. `brand` is de naam in de header op een telefoon. Regelhoogte lopende tekst `copy` (1,6), vanaf 768 px `copy-lg` (1,7). Letterafstand koppen `title` (-0,02em), kleine koppen en de naam `snug` (-0,01em).
- **Typografie app:** Inter (zelf gehost), alleen de merknaam in Bodoni. `html` 100%. Schaal: `caption` 12/16, `small` 14/20, `body` 16/24, `title` 18/24 600, `heading` 22/28 600, `display` 28/34 600. Invoervelden 16 px, zodat iOS niet inzoomt.
- **Ruimte:** Tailwind-stappen van 4 px. App: schermrand 16 px (telefoon), 24 (tablet), 32 (desktop); tussen groepen 24, binnen een groep 12.
- **Radius:** `control` 0.375rem (knoppen), `field` 0.5rem (velden, app-knoppen), `card` 1rem (kaart, formulier, foto), `full` (stip, teller, schakelaar). Alleen in de siteheader: `bar` en `menu`.
- **Schaduw:** `glow` (gouden siteknop), `photo`, `tile` (fototegel op home), `panel`, `pop` (menu, sheet). Geen losse schaduwen.
- **Beweging:** `fast` 150 ms (hover, druk), `base` 200 ms (keuze, sheet dicht), `slow` 300 ms (sheet open, reveal); curve `out` = `cubic-bezier(0.22,1,0.36,1)`. Site houdt daarnaast de knopglans van 700 ms (`shine`), het invloeien van secties in 600 ms (`reveal`) en het menu van 340 ms (`menu`). `prefers-reduced-motion` zet alles op 0.

## Designregels die we hier toepassen

| Regel | Waar | Bron |
|---|---|---|
| Tekst 4,5:1, groot of vet 3:1 | alles | WCAG 2.2 SC 1.4.3 |
| Randen van velden en statusaanduiding 3:1 | velden, schakelaars | SC 1.4.11 |
| Geen scrollen in twee richtingen bij 320 px | offerteregels, recepten, print | SC 1.4.10 |
| Focus zichtbaar en niet achter een balk | kop, tabbalk, opslagmelding | SC 2.4.7, 2.4.11 |
| Doel minimaal 24 px; wij houden 44 px aan (eis van de eigenaar, Apple-standaard) | alles | SC 2.5.8, HIG Accessibility |
| Fout in woorden, bij het veld, met oplossing | formulieren | SC 3.3.1, 3.3.3, HIG Writing |
| Statusmelding hoorbaar zonder focus te verplaatsen | opslaan, toast, laden | SC 4.1.3 |
| Wachtwoord mag geplakt en ingevuld worden | inloggen | SC 3.3.8 |
| Tabbalk is navigatie, geen acties; geen "Meer"-restbak | appnavigatie | HIG Tab bars |
| Zijbalk hooguit twee niveaus, geen kritieke actie onderaan | tablet, desktop | HIG Sidebars |
| Belangrijkste bovenaan | Vandaag, detail | HIG Layout |
| Direct iets tonen tijdens laden | skeletons | HIG Loading |
| Status bij het onderdeel, geen melding voor iets dat je kunt terugdraaien | opslaan, regel verwijderen | HIG Feedback, Alerts, Undo and redo |
| Eén sheet tegelijk, duidelijke uitgang | dag in agenda, statuskeuze, bewerken | HIG Sheets |
| Leeg scherm noemt de volgende stap | alle lijsten | HIG Writing |
| Blur alleen op zwevende lagen | tabbalk; verder nergens | HIG Materials |
| Merk wijkt voor inhoud | app: merknaam alleen in zijbalk, inloggen, print | HIG Branding |
| Geen beweging op handelingen die je vaak doet | afvinken | HIG Motion |
| `name`, icoon 192 en 512, `start_url`, `display` | manifest | MDN, Making PWAs installable |

Bronnen: github.com/w3c/wcag (guidelines/sc), developer.apple.com/design/human-interface-guidelines, github.com/mdn/content.

## App: indeling

**Navigatie (5 plekken, op elke breedte dezelfde namen en volgorde):** Vandaag · Aanvragen · Agenda · Inpakken · Beheer.
Telefoon (< 768): tabbalk onderin met safe-area. Tablet (768–1023): smalle zijbalk, icoon met label eronder. Desktop (≥ 1024): zijbalk met onder Beheer direct Pakketten, Cocktailkaart, Basisuitrusting, Openingstijden, Instellingen.

| Scherm | Route | Belangrijkste taak | Wat verandert |
|---|---|---|---|
| Vandaag | `/` | Zien wat nu moet en het meteen doen | "Eerst dit" bovenaan met de actie op de rij, dan komende klussen, dan cijfers als rustige regel in plaats van vier kaarten |
| Aanvragen | `/aanvragen` | De juiste klant vinden | Eén filterrij op fase (Open, Offerte, Geboekt, Archief, Alles), zoeken bovenaan, periode en exacte status in één filterknop |
| Aanvraag | `/aanvragen/:id` | Volgende stap zetten | Kop met naam, datum, status, Bellen, Mailen en één knop voor de volgende stap. Tabs: Overzicht (gegevens, notitie, tijdlijn), Offerte, Cocktails, Paklijst. Andere statussen in een menu |
| Agenda | `/agenda` | Zien of een dag vrij is, dag blokkeren | Telefoon: maandraster met stippen plus daglijst eronder. Tablet/desktop: maand of week. Dag opent in sheet |
| Inpakken | `/paklijsten` | Afvinken naast de bus | Klussen op datum met voortgang; lijst met rijen van minimaal 56 px |
| Beheer | `/beheer` (nieuw) | Zelden gebruikte onderdelen vinden | Vervangt "Meer". Lijst met de vijf onderdelen, weergave, app installeren, uitloggen |
| Pakketten, Cocktailkaart, Basisuitrusting, Openingstijden, Instellingen | bestaande routes | Aanpassen | Bewerken in sheet, recepten als kaartrijen op telefoon |
| Offerte afdrukken | `/print/offerte/:id` | PDF maken | Past op telefoon |
| Inloggen | – | Inloggen | Werking ongewijzigd |

Samengevoegd: klantgegevens + notitie + tijdlijn; "Meer" + losse beheerlinks; twee filterrijen tot één. Alle oude routes en `?tab=`-waarden blijven werken.

## Vaste regels (gelden voor elke taak)

- Niet: deployen, mergen, database (`supabase/`), werking van inloggen, uitloggen, vergrendeling, idle-logout. Geen gegevens naar echte diensten; `.env.local` wijst naar `127.0.0.1:54321`.
- Website: indeling, foto's, lettertypes, sfeer en teksten blijven. App: alle bestaande functies en gegevens blijven, bestaande API's.
- Geen losse hex, `rgba()`, willekeurige maten (`text-[…]`, `shadow-[…]`), standaard Tailwind-kleuren of `transition-all` buiten `src/styles/tokens.css` en `tailwind.*`. `npm run lint` controleert dit, ook op losse regelhoogte en letterafstand (`leading-[…]`, `tracking-[…]`) en in de andere bestanden van `src/styles` op losse kleuren, lettermaten, hoekrondingen en tijden.
- Tikvlak minimaal 44 × 44 px. Focus: 2 px `gold-light`, offset 2 px. Alles met toetsenbord en schermlezer.
- Elk appscherm: laden, leeg, fout met "Opnieuw proberen", gelukt. Een mislukte lading ziet er nooit uit als "leeg". Geen ontwikkelaarstaal ("voer migratie … uit") in meldingen.
- Geen paarse/blauwe gradients, glaseffect zonder functie, emoji als icoon, drie identieke kaarten op een rij, zwevende decoratie, loze zinnen. Geen nepdata, dode knoppen of "binnenkort".
- Teksten Nederlands, je-vorm, geen gedachtestreepjes, knop zegt wat er gebeurt. Code en commentaar Engels.
- Geen nieuwe runtime-afhankelijkheden zonder dat de taak ze noemt.
- Klaar = `npm run typecheck && npm run lint && npm test && npm run build` slaagt, geen consolefouten, geen horizontale scroll op 375, 768 en 1440, screenshots bekeken. De hoofdagent commit.

## Let op (invoer die de opdracht impliceert)

1. Dubbel tikken op Versturen of Opslaan: precies één aanvraag of rij.
2. Verbinding valt weg tijdens opslaan: wijziging blijft staan, melding met herkansing.
3. Lange namen ("Tom Hendriks-van der Woudenberg") en lange opmerkingen: afbreken, niet overlopen.
4. Bedragen met halve euro's: `€ 8,50`, nooit `€ 8,5`.
5. Verouderde app-versie na een deploy: nieuwe schil laadt vanzelf, nooit een wit scherm.

---

## Open punten voor de eigenaar

- Database: `business_email` staat op `Info@…`, pakketomschrijving mist het trema in "ingrediënten"; wijzigen kan in Instellingen en Pakketten.
- FAQ zegt dat workshops elke dag kunnen, de kalender blokkeert gesloten dagen.
- Reisafstand is in de offerteaanvraag altijd 5 km: er wordt nooit naar gevraagd, dus voorrijkosten "veraf" komen nooit in de schatting.
- Schatting rekent met de prijs uit Instellingen, de kaart op de site met de prijs van het pakket; die kunnen uiteenlopen.
- `AuthProvider` haalt een scherm weg als de beheerderscontrole halverwege door een verbindingsfout mislukt. Echte oplossing raakt het inlogsysteem.
- Bestaande workshopaanvragen op locatie hebben mogelijk een te laag cocktailaantal (zie W31).
- De mailtekst van een workshopaanvraag in de bar bevat nog een gedachtestreepje: "Arrangement: Bites (€ 32 p.p. — 1,5 tot 2 uur)" in `src/workshops/lib/reservering.ts`. Een test legt die tekst vast.
- De twee afbeeldingen in `public/kaarten/` worden door geen enkele pagina gebruikt.
- Twee vensters die in dezelfde seconde "Offerte maken" kiezen, maken twee offertes met elk een eigen nummer. Oplossing: een regel in de database die per aanvraag en versie één offerte toestaat.
- Tikken op "Markeren als verstuurd" terwijl "Regel toevoegen" nog bezig is, doet niets; een tweede tik werkt.
- Bij 1024 px met alleen de tekst verdubbeld schuiven de homepage, `/locatie/` en `/workshops/` 62 tot 81 px opzij. Gewoon inzoomen tot 200% gaat goed.
- De reden bij een geblokkeerde dag staat niet op de site, maar is wel publiek op te vragen. Afschermen vraagt een wijziging in de database.
- De privacyverklaring zegt "Bijgewerkt in augustus 2026", terwijl er daarna een zinsdeel uit is gehaald.
- `shot-admin.mjs` bevat een e-mailadres en wachtwoord in leesbare tekst, ook in de geschiedenis van git.
- Een verstuurde offerte is alleen in de app beschermd. Slaat een tweede venster een regel op terwijl de offerte net wordt verstuurd, dan kan die wijziging er nog in komen. Bij een afwijkend bedrag meldt de app dat zodra je de offerte opnieuw opent, bij een andere omschrijving niet. Oplossing: een regel in de database die wijzigen van een verstuurde offerte weigert.

---

## Taken

### T1: Fundament
**Bestanden:** nieuw `tailwind.preset.js`, `tailwind.site.config.js`, `tailwind.app.config.js`, `postcss.config.js`, `src/styles/{tokens,site,app}.css`, `eslint.config.js`, `scripts/check-tokens.mjs`; wijzig de vijf `index.html`, `vite.config.ts`, `package.json`, `tsconfig.json`, `vercel.json`, `src/shared/lib/{contact,format}.ts`, `scripts/copy-static.mjs`.
**Levert:** de tokennamen uit de tabel als Tailwind-klassen; `.btn-primary`, `.btn-ghost`, `.eyebrow` in `site.css`; scripts `typecheck`, `lint`, `check:tokens`; `formatEuro` toont `€ 1.240` en `€ 8,50`.
- [x] Test voor `formatEuro(8.5) === '€ 8,50'`, `formatEuro(1487.5) === '€ 1.487,50'`, `formatEuro(1240) === '€ 1.240'` (vaste spatie), eerst falend.
- [x] Tailwind 3.4.17 via PostCSS met `@config` per CSS-bestand. CDN-script en inline config uit alle pagina's. `index.html` wordt een gewone Vite-entry; het module-script importeert `src/shared/lib/supabase`.
- [x] ESLint 9 flat config met typescript-eslint, react-hooks, jsx-a11y. `check-tokens.mjs` kent een tijdelijke lijst van nog niet omgebouwde bestanden; elke latere taak haalt zijn bestanden eraf.
- [x] `.btn-primary`, `.btn-ghost`, `.eyebrow` in `@layer components`, zodat utilities blijven winnen. `.save-bar`, `.undo-toast` en oude tokennamen blijven als alias tot T2. `copy-static.mjs` weg.
- [ ] (niet in de code na te gaan; de beelden stonden buiten de repo) Pixelvergelijking met de nulmeting. Website: alleen W12, W19, W20 zichtbaar. App: ook achtergrond- en paneelkleur.

### S1: Gedeelde sitecomponenten en homepage
**Bestanden:** `src/shared/components/{Button,Nav,Footer,Hero,PhotoText,Carousel,Faq,SectionHeading,Reveal}.tsx`, `src/home/**`, `index.html`, `scripts/prerender.mjs`, `src/{locatie,workshops}/App.tsx` en hun Hero/About/Sfeer/Faq/Footer.
**Levert:** `<Button variant="primary"|"ghost" size="md"|"sm" href?>`, `<SectionHeading eyebrow title intro align="center"|"left">`, `<Footer page>`; homepage in React met dezelfde inhoud; alle publieke pagina's staan als HTML in `dist`.
**Ook:** `src/*/main.tsx` van de publieke pagina's, `src/privacy/App.tsx` (alleen Footer/entry), `package.json`, `vite.config.ts`.
- [x] Voorrenderen via een Vite SSR-build. De Supabase-client wordt pas in effecten geladen, dus de build werkt zonder env. `hydrateRoot`; datumafhankelijke delen (kalender) pas na mount. Formulieren krijgen een `<noscript>` met telefoon en e-mail. Geen hydration-waarschuwingen.
- [x] Homepage-inhoud één op één overzetten; openingstijden via `src/shared/lib/data`, met dezelfde vaste tijden als terugval.
- [x] W5–W7, W9, W13–W15, W21–W24, W27, W29 (eigen bestanden).
- [x] Controle met JavaScript uit: alle vier de pagina's tonen hun tekst.

### S2: Offerteaanvraag
**Bestanden:** `src/locatie/components/QuoteWizard/**`, `src/shared/components/{StepIndicator,Calendar,FormField}.tsx`, tests ernaast.
**Levert:** `<StepIndicator steps={string[]} current={number}>`, `<FormField label error hint>`, `validateStep(step, state, ctx): Record<string,string>` met tests.
- [x] Tests voor `validateStep`: lege velden, 0 gasten, 49 cocktails bij minimum 50, meer dan `max_guests`, datum in verleden of geblokkeerd, ongeldig e-mailadres, geldig geheel geeft `{}`.
- [x] W1, W2, W8, W10, W16–W19, W26, W28. Dubbel klikken op versturen geeft één rij.
- [x] Bij mislukt versturen blijft alles ingevuld en noemt de melding e-mail en telefoon.

### S3: Workshops, privacy, restfouten
**Bestanden:** `src/workshops/**`, `src/privacy/**`, `src/shared/components/KaartDialog.tsx`.
- [x] W11, W16, W17, W19, W21, W24, W25, W29. Mailto-gedrag en invoer in de database blijven zoals ze zijn.
- [x] Lijst van nog niet omgebouwde sitebestanden in `check-tokens.mjs` is leeg.

### A1: Appbasis, navigatie, installatie, Vandaag
**Bestanden:** `src/shared/lib/workflow.ts` + test, `src/admin/ui/**` (nieuw), `src/admin/pages/BaseKit.tsx`, `src/admin/layout/**`, `src/admin/App.tsx`, `src/admin/theme.tsx`, `src/admin/pages/{Overview→Today,Manage}.tsx`, `admin/index.html`, `public/admin/{manifest.webmanifest,sw.js,icon-192.png,icon-512.png,icon-maskable-512.png}`, `src/admin/lib/{useLoad,install}.ts`, `vercel.json`, `vite.config.ts`.
**Levert:** `Button` (`primary|secondary|quiet|danger`, `busy`), `IconButton`, `TextField`, `SelectField`, `TextArea`, `Switch`, `Checkbox`, `CheckRow`, `SearchField`, `Disclosure`, `ProgressBar`, `Segmented`, `Tabs`, `Sheet` (native `<dialog>`: onderin op telefoon, rechts vanaf 768; `onRequestClose` voor niet-opgeslagen werk), `ConfirmDialog`, `Menu`, `List`/`ListRow`, `StatusBadge`, `Skeleton`, `EmptyState`, `ErrorState({onRetry})`, `useToast()` (`success|error|undo`), `SaveIndicator` (vervangt `SaveBar`: alleen zichtbaar bij wijziging, bezig, fout en kort na opslaan; knop "Nu opslaan"), `PageHeader`; `useLoad<T>(fn, deps): {data, setData, error, loading, reload}`. Toasts renderen in de bovenste open dialoog, zodat "Ongedaan maken" ook daar werkt.
- [x] Tests voor `useLoad`-logica (verouderd antwoord genegeerd, fout, herkansing) en voor de volgorde van "Eerst dit".
- [x] Serviceworker met bereik `/admin/`: de build schrijft bestandslijst en versiehash in `dist/admin/sw.js`; alleen in productie geregistreerd. Navigatie eerst via netwerk, daarna de bewaarde schil; `/assets/` uit cache; Supabase-antwoorden nooit bewaren. Nieuwe versie: herladen bij een schermwissel, alleen als niets onopgeslagen is.
- [x] Offline-balk. Als het controleren van de beheerder door een verbindingsfout mislukt, toont `Gate` "Geen verbinding" met herkansing in plaats van "geen toegang" (alleen weergave; `AuthProvider` blijft zoals hij is).
- [x] `viewport-fit=cover`, apple-touch-icon, theme-color, zelf gehoste Inter en Bodoni (`@fontsource-variable/inter`, `@fontsource/bodoni-moda`). Onbekend adres: scherm "Niet gevonden" met link naar Vandaag. Error boundary met herladen.
- [x] "Eerst dit" krijgt het signaal "offerte zonder reactie" op basis van `nudge_quote_days`; die instelling deed tot nu toe niets. Route `/basisuitrusting` erbij.
- [x] Installeren: knop in Beheer als de browser het aanbiedt; op iPhone/iPad uitleg "Deel, Zet op beginscherm".
- [x] Weergave: automatisch, licht, donker; bestaande keuze in `admin-theme` blijft gelden.

### A2: Aanvragen en detail
**Bestanden:** `src/admin/pages/{Requests,RequestDetail}.tsx`, `pages/tabs/**`, `components/StatusStepper.tsx`, `lib/generatePacking.ts`, `lib/saveState.tsx`, `components/SaveBar.tsx`.
- [x] Eerst: mislukte rijen gaan terug in de wachtrij van `useRowSaver`, met test (mislukt, daarna herkansing slaagt).
- [x] Fase-indeling met tellers: Open = nieuw + bekeken; Offerte = offerte verstuurd; Geboekt = geboekt t/m betaald (deze drie alleen als de datum nog komt); Archief = `isArchived` (datum voorbij, afgewezen, geannuleerd); Alles = alles. Termijnkolom gebruikt `nudge_new_days`. Tests voor fase, periode, status en zoekterm.
- [x] Paklijst herbouwen: eerst nieuwe rijen toevoegen, dan de oude op id verwijderen. Cocktails: upsert op `(request_id, cocktail_id)`, daarna alleen de verwijderde weg.
- [x] Bestaande functies blijven: Gebeld/Gemaild/WhatsApp/Notitie vastleggen, interne notitie, Verdeel gelijk, inkooplijst, sorteren op categorie/houdbaarheid, melding verouderde lijst, eigen regels, opnieuw genereren met waarschuwing, regel wijzigen/verwijderen, nieuwe offerteversie, verstuurd, klant akkoord/wijst af, voorbeeld/afdrukken, waarschuwing bij verlaten.
- [x] Alle overgangen uit `allowedTransitions` bereikbaar; elke mutatie toont een fout als hij mislukt en draait de weergave terug.
- [x] Offerteregels en totalen passen op 320 px. Paklijst: rijen 56 px, voortgang blijft in beeld, afvinken direct zichtbaar en teruggedraaid bij een fout.

### A3: Agenda en Inpakken
**Bestanden:** `src/admin/pages/{Agenda,PackingLists}.tsx`, `src/admin/components/agenda/**`.
- [x] Maandraster op telefoon met stippen en daglijst; dagen met pijltoetsen te bedienen; legenda ook voor schermlezers.
- [x] Maand en week blijven op elke breedte; week is op de telefoon een daglijst. Dagsheet houdt gegevens, bellen, mailen, open aanvraag. `/paklijsten?tab=basis` stuurt door naar `/basisuitrusting`.
- [x] Blokkeren en opheffen melden gelukt of mislukt, opheffen met "Ongedaan maken".

### A4: Beheerschermen, print, inloggen
**Bestanden:** `src/admin/pages/{ServicePackages,CocktailMenu,Availability,ServiceSettings,PrintQuote,BaseKit}.tsx`, `components/{IngredientEditor,PackingTemplateEditor}.tsx`, `auth/{Login,IdleWarning}.tsx` (alleen opmaak).
- [x] Bestaande functies blijven: voorbeeldberekening met gasten en cocktails, sjabloon aanmaken, inactief zetten als iets in gebruik is, waarschuwing bij weggooien, uitgelicht/actief, ongedaan maken. Print opent in de geïnstalleerde app in hetzelfde venster, met "Terug".
- [x] Recepten en sjablonen als kaartrijen onder 1024 px. Schakelaars in tokenkleuren. Print past op 375 px en blijft wit op papier.

### T2: Opruimen en documentatie
- [x] Ongebruikte bestanden weg die door deze ombouw overbodig zijn: de elf doorverwijzingen en oude onderdelen in `src/admin/components/`, `lib/undo.ts`, vijf iconen en `STATUS_LABELS_SHORT`.
- [x] Lijsten met nog niet omgebouwde bestanden weg voor tokens én ESLint; beide controles gelden voor elk bestand. Oude tokennamen weg uit `app.css` en de twee Tailwind-configuraties.
- [x] `CLAUDE.md` §2, §6, §7, §8 bijgewerkt. §3 klopte nog.
- [x] Offerte verstuurd vanuit "Nieuw" zet de aanvraag op "Offerte verstuurd". Cocktails zonder gevraagd aantal krijgen geen oordeel. Totalen van de offerte blijven op één regel. Een regel begint nergens meer met een punt (`ui/Facts.tsx`).

### C1: Onafhankelijke controle
- [x] Nieuwe subagent loopt alle eisen uit fase 4 na; bevindingen gaan terug naar bouwers tot er niets belangrijks meer openstaat. Wat bewust blijft staan, staat bij de open punten.
