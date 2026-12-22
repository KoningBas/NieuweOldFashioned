// A word about a row that stands out from the rest. For where a request is in
// the process, use StatusBadge.

const TONES = { gold: 'text-gold-light', muted: 'text-prose' } as const;

export function Badge({ tone = 'muted', children }: { tone?: keyof typeof TONES; children: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-1 text-caption font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}
