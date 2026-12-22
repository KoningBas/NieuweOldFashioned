import { EMAIL, TELEFOON, TELEFOON_HREF } from '../lib/contact';

/** Takes the place of a form that cannot work without JavaScript. The form itself gets `js-only`. */
export function FormNoScript() {
  return (
    <noscript>
      <p className="text-balance text-center text-base md:text-xl leading-copy-lg text-prose">
        Dit formulier werkt alleen met JavaScript. Bel{' '}
        <a href={TELEFOON_HREF} className="text-link">{TELEFOON}</a> of mail{' '}
        <a href={`mailto:${EMAIL}`} className="text-link">{EMAIL}</a>, dan regelen we het zo.
      </p>
    </noscript>
  );
}
