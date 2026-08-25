// Filter strips appear on four screens. They used to disagree: a solid gold
// pill here, a gold-tinted outline there. Selection now looks the same
// everywhere it appears — tinted fill, gold-light text, a ring on the inside —
// and a full-strength gold fill stays reserved for buttons that do something.

export const SEGMENT_GROUP =
  'inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-elevated p-1 shadow-panel';

/** Eight filters wrap to four rows on a phone and push the list off screen.
 *  This variant scrolls sideways instead, the way the detail tabs already do. */
export const SEGMENT_GROUP_SCROLL =
  'flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface-elevated p-1 shadow-panel [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden';

export function segmentClass(active: boolean, size: 'sm' | 'md' = 'sm') {
  const height = size === 'md' ? 'h-10 px-4 text-[0.9375rem]' : 'h-9 px-3 text-sm';
  const state = active
    ? 'bg-gold/[0.14] font-medium text-gold-light shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.32)]'
    : 'text-muted hover:bg-white/[0.05] hover:text-white';
  return `inline-flex items-center gap-1.5 rounded-lg transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2 ${height} ${state}`;
}

/** The count that rides along inside a segment. */
export function segmentCountClass(active: boolean) {
  return `rounded-full px-1.5 text-xs tabular-nums ${
    active ? 'bg-gold/20 text-gold-light' : 'bg-white/[0.08] text-muted'
  }`;
}
