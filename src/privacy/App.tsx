import type { ReactNode } from 'react';
import { Button } from '../shared/components/Button';
import { ADRES, EMAIL, NIX18, TELEFOON, TELEFOON_HREF } from '../shared/lib/contact';

function BackLink() {
  return (
    <Button variant="ghost" size="sm" href="/">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </svg>
      Terug naar de homepage
    </Button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 lg:mt-16">
      <h2 className="mb-4 font-heading text-xl font-medium leading-tight text-white text-balance md:text-2xl md:leading-tight">{title}</h2>
      {children}
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-lg leading-copy-lg text-pretty last:mb-0">{children}</p>;
}

function Terms({ children }: { children: ReactNode }) {
  return <dl className="mb-6 flex flex-col gap-5">{children}</dl>;
}

function Term({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-lg leading-normal text-white">{name}</dt>
      <dd className="mt-0.5 text-base leading-copy-lg">{children}</dd>
    </div>
  );
}

export function App() {
  return (
    <main className="px-5 pb-16 pt-6 text-prose md:pt-8 lg:pb-28 lg:pt-12">
      <div className="mx-auto max-w-[66ch]">
        <BackLink />

        <article className="reveal-in mt-10 lg:mt-16">
          {/* The soft hyphen lets the narrowest phones break the word. */}
          <h1 className="font-heading text-3xl font-medium tracking-title text-white min-[414px]:text-4xl md:text-5xl">
            {'Privacy\u00ADverklaring'}
          </h1>
          <hr className="mt-6 h-0.5 w-16 border-0 bg-gold" />
          <p className="mt-6 text-base text-muted">Bijgewerkt in augustus 2026</p>
          <p className="mb-14 mt-6 text-lg leading-copy-lg text-pretty lg:mb-20">
            Wij bewaren alleen wat we nodig hebben om je aanvraag te beantwoorden en je avond te
            regelen. Hieronder staat wat dat is, wie het ziet en hoe je het laat verwijderen.
          </p>

          <Section title="Wie je gegevens bewaart">
            <P>
              The Old Fashioned, {ADRES}. Wij bepalen wat er met je gegevens gebeurt en zijn
              daarop aanspreekbaar. Vragen gaan naar{' '}
              <a className="text-link" href={`mailto:${EMAIL}?subject=Vraag%20over%20privacy`}>{EMAIL}</a> of{' '}
              <a className="text-link" href={TELEFOON_HREF}>{TELEFOON}</a>.
            </P>
          </Section>

          <Section title="Wat je invult bij een offerte op locatie">
            <P>Het formulier op de pagina Op Locatie vraagt om:</P>
            <Terms>
              <Term name="Naam, e-mailadres en telefoonnummer">Zodat we je kunnen bereiken en de offerte kunnen sturen.</Term>
              <Term name="Soort gelegenheid, datum en aantal gasten">Zodat we weten of we die dag vrij zijn en wat je nodig hebt.</Term>
              <Term name="Plaats en postcode van de locatie">Daarmee bepalen we de reisafstand vanaf Rijssen.</Term>
              <Term name="Aantal cocktails en het gekozen pakket">Daarop baseren we je offerte.</Term>
              <Term name="Je opmerkingen">Alles wat je zelf kwijt wilt over de avond.</Term>
            </Terms>
            <P>
              Bij een workshopreservering vragen we je naam, e-mailadres en telefoonnummer, plus
              het arrangement, het aantal personen, de datum en de starttijd.
            </P>
          </Section>

          <Section title="Waarvoor we ze gebruiken">
            <P>
              We beantwoorden je aanvraag, maken een offerte en plannen de boeking in. Gaat het
              door, dan gebruiken we dezelfde gegevens om in te kopen, de bar op te bouwen en de
              factuur te maken.
            </P>
            <P>
              Daarmee voeren we uit wat je ons vraagt, en bij de facturen houden we ons aan de
              administratieplicht. Andere grondslagen gebruiken we niet.
            </P>
            <P>
              Geen nieuwsbrief, geen advertenties, geen doorverkoop. Je hoort van ons over je
              eigen aanvraag en verder niet.
            </P>
          </Section>

          <Section title="Wie ze verder ziet">
            <P>
              Drie partijen verwerken gegevens in onze opdracht en mogen die niet voor zichzelf
              gebruiken:
            </P>
            <Terms>
              <Term name="Supabase">De database waarin aanvragen, offertes en facturen staan.</Term>
              <Term name="Vercel">De hosting van deze website.</Term>
              <Term name="Google Fonts">Levert de lettertypen en ziet daarbij je IP-adres.</Term>
            </Terms>
            <P>Daarbuiten geven we niets door, behalve als de wet ons daartoe verplicht.</P>
          </Section>

          <Section title="Hoe lang we ze bewaren">
            <P>
              Vraag je een offerte aan en boek je niet, dan verwijderen we je gegevens binnen
              twaalf maanden. Boek je wel, dan houden we ze zolang de samenwerking loopt.
            </P>
            <P>
              Facturen en wat daarbij hoort bewaren we zeven jaar. Dat is geen keuze van ons: de
              Belastingdienst schrijft die termijn voor.
            </P>
          </Section>

          <Section title="Cookies">
            <P>
              Op deze pagina en de rest van de publieke site staat geen bezoekersstatistiek en
              geen advertentiecode. We volgen je niet tussen websites en zetten geen
              trackingcookies.
            </P>
          </Section>

          <Section title="Wat je van ons kunt vragen">
            <Terms>
              <Term name="Inzage">Een overzicht van alles wat we van je hebben.</Term>
              <Term name="Correctie">Een verkeerd nummer of adres laten aanpassen.</Term>
              <Term name="Verwijdering">Je gegevens laten wissen, op de facturen na die we moeten bewaren.</Term>
              <Term name="Bezwaar">Aangeven dat we je gegevens ergens niet voor mogen gebruiken.</Term>
              <Term name="Een kopie">Je gegevens in een bestand, zodat je ze kunt meenemen.</Term>
            </Terms>
            <P>
              Mail naar <a className="text-link" href={`mailto:${EMAIL}?subject=Verzoek%20over%20mijn%20gegevens`}>{EMAIL}</a>{' '}
              en je hoort binnen een maand van ons. Kom je er met ons niet uit, dan kun je een
              klacht indienen bij de{' '}
              <a className="text-link" href="https://www.autoriteitpersoonsgegevens.nl/" target="_blank" rel="noopener noreferrer">
                Autoriteit Persoonsgegevens
              </a>.
            </P>
          </Section>

          <Section title="Contact">
            <P>
              The Old Fashioned<br />
              {ADRES}<br />
              <a className="text-link" href={TELEFOON_HREF}>{TELEFOON}</a><br />
              <a className="text-link" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </P>
          </Section>

          <hr className="mt-10 border-line lg:mt-14" />
          <p className="mt-6 text-base text-muted">{NIX18}</p>
        </article>

        <div className="mt-10 lg:mt-14">
          <BackLink />
        </div>
      </div>
    </main>
  );
}
