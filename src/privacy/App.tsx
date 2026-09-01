import { ADRES, EMAIL, NIX18, TELEFOON, TELEFOON_HREF } from '../shared/lib/contact';

/** Page-only CSS. The shell's <style> block is shared across pages and stays untouched. */
const LEGAL_CSS = `
  .legal-page {
    --measure: 66ch;
    padding: clamp(1.5rem, 5vw, 3rem) 1.25rem clamp(4rem, 10vw, 7rem);
  }
  .legal-wrap { max-width: var(--measure); margin: 0 auto; }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    padding: 0.5rem 1.1rem 0.5rem 0.9rem;
    border: 1px solid rgba(200, 146, 42, 0.4);
    border-radius: 4px;
    color: #C4B7A6;
    font-size: 1rem;
    letter-spacing: 0.02em;
    text-decoration: none;
    background: transparent;
    transition: color 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
  }
  .back-link:hover { color: #fff; border-color: #C8922A; background-color: rgba(200, 146, 42, 0.1); }
  .back-link:focus-visible { outline: 2px solid #E8B86D; outline-offset: 3px; }
  .back-link svg { transition: transform 0.2s ease; }
  .back-link:hover svg { transform: translateX(-3px); }

  .legal h1 {
    font-family: 'Bodoni Moda', Georgia, serif;
    font-size: clamp(2.2rem, 7vw, 3.4rem);
    font-weight: 500;
    line-height: 1.1;
    letter-spacing: -0.02em;
    text-wrap: balance;
    color: #fff;
    margin: 0;
  }
  .legal h2 {
    font-family: 'Bodoni Moda', Georgia, serif;
    font-size: clamp(1.35rem, 3.5vw, 1.7rem);
    font-weight: 500;
    line-height: 1.25;
    text-wrap: balance;
    color: #fff;
    margin: 0 0 0.9rem;
  }
  .legal section { margin-top: clamp(2.5rem, 6vw, 3.75rem); }
  /* The intro gets a wider break than the sections do, so the page starts once. */
  .legal section:first-of-type { margin-top: clamp(3.25rem, 8vw, 5rem); }
  .legal p {
    font-size: 1.08rem;
    line-height: 1.75;
    color: #C4B7A6;
    text-wrap: pretty;
    margin: 0 0 1rem;
  }
  .legal p:last-child { margin-bottom: 0; }
  .legal a:not(.back-link) {
    color: #C8922A;
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-thickness: 1px;
    transition: color 0.2s ease;
  }
  .legal a:not(.back-link):hover { color: #E8B86D; }
  .legal a:not(.back-link):focus-visible { outline: 2px solid #E8B86D; outline-offset: 3px; border-radius: 2px; }

  .legal dl { margin: 0 0 1.5rem; }
  .legal dt {
    font-size: 1.08rem;
    line-height: 1.5;
    color: #fff;
    margin-top: 1.15rem;
  }
  .legal dd {
    font-size: 1.02rem;
    line-height: 1.7;
    color: #C4B7A6;
    margin: 0.15rem 0 0;
  }

  .legal .accent {
    width: 64px;
    height: 2px;
    border: 0;
    background: #C8922A;
    margin: 1.6rem 0 0;
  }
  .legal .rule {
    height: 1px;
    border: 0;
    background: rgba(255, 255, 255, 0.1);
    margin: clamp(2.5rem, 6vw, 3.5rem) 0 0;
  }
  .legal .meta { font-size: 0.95rem; color: #8A7A6A; }

  .legal-outro { margin-top: clamp(2.5rem, 6vw, 3.5rem); }

  /* Content is visible by default; the fade only softens the first paint. */
  @media (prefers-reduced-motion: no-preference) {
    .legal { animation: legal-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
  }
  @keyframes legal-in {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: none; }
  }
`;

function BackLink() {
  return (
    <a href="/" className="back-link">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </svg>
      Terug naar de homepage
    </a>
  );
}

export function App() {
  return (
    <>
      <style>{LEGAL_CSS}</style>

      <main className="legal-page">
        <div className="legal-wrap">
          <BackLink />

          <article className="legal" style={{ marginTop: 'clamp(2.5rem, 7vw, 4rem)' }}>
            <h1>Privacyverklaring</h1>
            <hr className="accent" />
            <p className="meta" style={{ marginTop: '1.4rem' }}>Bijgewerkt in augustus 2026</p>
            <p style={{ marginTop: '1.5rem' }}>
              Wij bewaren alleen wat we nodig hebben om je aanvraag te beantwoorden en je avond te
              regelen. Hieronder staat wat dat is, wie het ziet en hoe je het laat verwijderen.
            </p>

            <section>
              <h2>Wie je gegevens bewaart</h2>
              <p>
                The Old Fashioned, {ADRES}. Wij bepalen wat er met je gegevens gebeurt en zijn
                daarop aanspreekbaar. Vragen gaan naar{' '}
                <a href={`mailto:${EMAIL}?subject=Vraag%20over%20privacy`}>{EMAIL}</a> of{' '}
                <a href={TELEFOON_HREF}>{TELEFOON}</a>.
              </p>
            </section>

            <section>
              <h2>Wat je invult bij een offerte op locatie</h2>
              <p>Het formulier op de pagina Op Locatie vraagt om:</p>
              <dl>
                <dt>Naam, e-mailadres en telefoonnummer</dt>
                <dd>Zodat we je kunnen bereiken en de offerte kunnen sturen.</dd>

                <dt>Soort gelegenheid, datum en aantal gasten</dt>
                <dd>Zodat we weten of we die dag vrij zijn en wat je nodig hebt.</dd>

                <dt>Plaats en postcode van de locatie</dt>
                <dd>Daarmee bepalen we de reisafstand vanaf Rijssen.</dd>

                <dt>Aantal cocktails en het gekozen pakket</dt>
                <dd>Daarop baseren we je offerte.</dd>

                <dt>Je opmerkingen</dt>
                <dd>Alles wat je zelf kwijt wilt over de avond.</dd>
              </dl>
              <p>
                Bij een workshopreservering vragen we je naam, e-mailadres en telefoonnummer, plus
                het arrangement, het aantal personen, de datum en de starttijd.
              </p>
            </section>

            <section>
              <h2>Waarvoor we ze gebruiken</h2>
              <p>
                We beantwoorden je aanvraag, maken een offerte en plannen de boeking in. Gaat het
                door, dan gebruiken we dezelfde gegevens om in te kopen, de bar op te bouwen en de
                factuur te maken.
              </p>
              <p>
                Daarmee voeren we uit wat je ons vraagt, en bij de facturen houden we ons aan de
                administratieplicht. Andere grondslagen gebruiken we niet.
              </p>
              <p>
                Geen nieuwsbrief, geen advertenties, geen doorverkoop. Je hoort van ons over je
                eigen aanvraag en verder niet.
              </p>
            </section>

            <section>
              <h2>Wie ze verder ziet</h2>
              <p>
                Drie partijen verwerken gegevens in onze opdracht en mogen die niet voor zichzelf
                gebruiken:
              </p>
              <dl>
                <dt>Supabase</dt>
                <dd>De database waarin aanvragen, offertes en facturen staan.</dd>

                <dt>Vercel</dt>
                <dd>De hosting van deze website.</dd>

                <dt>Google Fonts</dt>
                <dd>Levert de lettertypen en ziet daarbij je IP-adres, net als de CDN die de opmaak laadt.</dd>
              </dl>
              <p>Daarbuiten geven we niets door, behalve als de wet ons daartoe verplicht.</p>
            </section>

            <section>
              <h2>Hoe lang we ze bewaren</h2>
              <p>
                Vraag je een offerte aan en boek je niet, dan verwijderen we je gegevens binnen
                twaalf maanden. Boek je wel, dan houden we ze zolang de samenwerking loopt.
              </p>
              <p>
                Facturen en wat daarbij hoort bewaren we zeven jaar. Dat is geen keuze van ons: de
                Belastingdienst schrijft die termijn voor.
              </p>
            </section>

            <section>
              <h2>Cookies</h2>
              <p>
                Op deze pagina en de rest van de publieke site staat geen bezoekersstatistiek en
                geen advertentiecode. We volgen je niet tussen websites en zetten geen
                trackingcookies.
              </p>
            </section>

            <section>
              <h2>Wat je van ons kunt vragen</h2>
              <dl>
                <dt>Inzage</dt>
                <dd>Een overzicht van alles wat we van je hebben.</dd>

                <dt>Correctie</dt>
                <dd>Een verkeerd nummer of adres laten aanpassen.</dd>

                <dt>Verwijdering</dt>
                <dd>Je gegevens laten wissen, op de facturen na die we moeten bewaren.</dd>

                <dt>Bezwaar</dt>
                <dd>Aangeven dat we je gegevens ergens niet voor mogen gebruiken.</dd>

                <dt>Een kopie</dt>
                <dd>Je gegevens in een bestand, zodat je ze kunt meenemen.</dd>
              </dl>
              <p>
                Mail naar <a href={`mailto:${EMAIL}?subject=Verzoek%20over%20mijn%20gegevens`}>{EMAIL}</a>{' '}
                en je hoort binnen een maand van ons. Kom je er met ons niet uit, dan kun je een
                klacht indienen bij de{' '}
                <a href="https://www.autoriteitpersoonsgegevens.nl/" target="_blank" rel="noopener noreferrer">
                  Autoriteit Persoonsgegevens
                </a>.
              </p>
            </section>

            <section>
              <h2>Contact</h2>
              <p>
                The Old Fashioned<br />
                {ADRES}<br />
                <a href={TELEFOON_HREF}>{TELEFOON}</a><br />
                <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </p>
            </section>

            <hr className="rule" />
            <p className="meta" style={{ marginTop: '1.4rem' }}>{NIX18}</p>
          </article>

          <div className="legal-outro">
            <BackLink />
          </div>
        </div>
      </main>
    </>
  );
}
