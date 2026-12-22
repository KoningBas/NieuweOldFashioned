import { useEffect, useRef } from 'react';

export const SEND_LABEL = 'Voorbeeld: verstuurt niets';

/** Under the last button of a form on the site. */
export function NothingSent({ pressed, real }: { pressed: boolean; real?: string }) {
  const answer = useRef<HTMLParagraphElement>(null);
  // The button is often at the edge of the screen, with the answer below it.
  useEffect(() => { if (pressed) answer.current?.scrollIntoView({ block: 'nearest' }); }, [pressed]);
  return (
    <>
      <p className="mt-3 text-base leading-copy text-prose">
        {real && `${real} `}In deze voorbeeldversie wordt niets verstuurd.
      </p>
      <p ref={answer} role="status" className="mt-2 scroll-mb-4 text-base leading-copy text-gold-light">
        {pressed && 'Je hebt alles goed ingevuld. Er is niets verstuurd, want dit is een voorbeeldversie.'}
      </p>
    </>
  );
}
