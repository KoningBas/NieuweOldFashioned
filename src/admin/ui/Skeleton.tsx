// Holds the shape of what is coming, so nothing jumps when it lands.

export function Skeleton({ className = 'h-4 w-32' }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-control bg-line ${className}`} />;
}

/** Placeholder for a List. Says "Laden" to screen readers. */
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="rounded-card border border-line bg-surface-elevated">
      <span className="sr-only">Laden</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-4 border-b border-line px-4 py-4 last:border-b-0">
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className={`h-4 ${i % 2 ? 'w-2/5' : 'w-1/2'}`} />
            <Skeleton className={`h-3 ${i % 2 ? 'w-3/5' : 'w-2/3'}`} />
          </span>
        </div>
      ))}
    </div>
  );
}
