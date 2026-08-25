export function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-surface-elevated p-5 shadow-panel">
      <div className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">{label}</div>
      <div className="text-[1.75rem] font-semibold leading-none text-gold-light">{value}</div>
    </div>
  );
}
