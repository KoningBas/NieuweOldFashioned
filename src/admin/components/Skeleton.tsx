// Loading placeholders that hold the layout so nothing jumps when data lands.

export function SkeletonRows({ rows = 4, height = 'h-16' }: { rows?: number; height?: string }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`${height} animate-pulse rounded-xl border border-line bg-surface-elevated shadow-panel motion-reduce:animate-none shadow-panel`} />
      ))}
    </div>
  );
}

export function SkeletonBlock({ className = 'h-32' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl border border-line bg-surface-elevated shadow-panel motion-reduce:animate-none shadow-panel ${className}`} aria-hidden="true" />;
}
