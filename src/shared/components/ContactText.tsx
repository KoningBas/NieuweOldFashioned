import { Fragment } from 'react';
import { EMAIL, TELEFOON, TELEFOON_HREF } from '../lib/contact';

const HREF: Record<string, string> = { [EMAIL]: `mailto:${EMAIL}`, [TELEFOON]: TELEFOON_HREF };

/** Plain text in which our own email address and phone number are links. */
export function ContactText({ children }: { children: string }) {
  return children.split(new RegExp(`(${EMAIL}|${TELEFOON})`)).map((part, i) =>
    HREF[part] ? (
      <a key={i} href={HREF[part]} className="text-link">{part}</a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
