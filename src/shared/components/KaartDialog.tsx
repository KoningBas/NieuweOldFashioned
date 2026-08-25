import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Path to the menu image, served from public/. */
  src: string;
  /** Button text, and the accessible name of the dialog. */
  label: string;
  /** Describes the menu for anyone who cannot see the image. */
  alt: string;
}

/**
 * Opens a menu image over the page.
 *
 * The menu is a flat image the owner swaps out by hand, so the one thing this
 * must never do is promise a menu that is not there: if the file 404s, the
 * button takes itself off the page rather than leaving a dead control behind.
 *
 * Uses native <dialog> with showModal(), which brings the focus trap, the Esc
 * handler and the top-layer stacking for free. A hand-rolled overlay inside the
 * section would be clipped by the section's own stacking context.
 */
export function KaartDialog({ src, label, alt }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<'checking' | 'ready' | 'missing'>('checking');

  useEffect(() => {
    const img = new Image();
    img.onload = () => setStatus('ready');
    img.onerror = () => setStatus('missing');
    img.src = src;
  }, [src]);

  // Clicking the backdrop closes. The dialog element itself covers only the
  // panel, so a click landing on <dialog> and not on its child is a backdrop hit.
  function onClick(e: React.MouseEvent<HTMLDialogElement>) {
    if (e.target === ref.current) ref.current?.close();
  }

  if (status !== 'ready') return null;

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="btn-primary inline-flex items-center gap-3 rounded-md px-8 py-4 font-body text-base sm:text-lg"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
        {label}
      </button>

      <dialog ref={ref} onClick={onClick} aria-label={label} className="kaart-dialog">
        <div className="kaart-panel">
          <img src={src} alt={alt} className="kaart-img" />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Sluiten"
            className="kaart-close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </dialog>

      <style>{CSS}</style>
    </>
  );
}

const CSS = `
  .kaart-dialog {
    padding: 0;
    border: none;
    background: transparent;
    max-width: min(100vw - 2rem, 900px);
    max-height: calc(100dvh - 2rem);
    overflow: visible;
  }
  .kaart-dialog::backdrop {
    background: rgba(0, 0, 0, 0.82);
    backdrop-filter: blur(6px);
  }
  .kaart-panel { position: relative; }
  .kaart-img {
    display: block;
    width: 100%;
    height: auto;
    max-height: calc(100dvh - 2rem);
    object-fit: contain;
    border-radius: 10px;
    box-shadow: 0 40px 90px -30px rgba(0, 0, 0, 0.95);
  }
  .kaart-close {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 999px;
    background: rgba(13, 13, 13, 0.7);
    backdrop-filter: blur(4px);
    color: #fff;
    cursor: pointer;
    transition: background-color 200ms ease, border-color 200ms ease;
  }
  .kaart-close:hover { background: rgba(13, 13, 13, 0.9); border-color: #E8B86D; color: #E8B86D; }
  .kaart-close:focus-visible { outline: 2px solid #E8B86D; outline-offset: 2px; }

  .kaart-dialog[open] { animation: kaart-in 260ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes kaart-in {
    from { opacity: 0; transform: translateY(8px) scale(0.98); }
    to   { opacity: 1; transform: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .kaart-dialog[open] { animation: none; }
    .kaart-close { transition: none; }
  }
`;
