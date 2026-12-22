/** At the very bottom of every screen, on the site and in the app. The room it
 *  takes is --demo-bar (tokens.css). */
export function DemoBar() {
  return (
    <aside
      aria-label="Voorbeeldversie"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[var(--demo-bar)] items-center justify-center border-t border-line bg-surface-raised px-4 pb-[env(safe-area-inset-bottom)] text-center text-xs text-prose print:hidden"
    >
      <p className="text-balance">Voorbeeldversie met verzonnen gegevens. Wijzigen staat uit.</p>
    </aside>
  );
}
