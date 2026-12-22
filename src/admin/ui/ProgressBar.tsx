interface Props {
  value: number;
  max: number;
  /** What is being counted: "Ingepakt". Also read out. */
  label: string;
  /** Hide the text when the row already says it. */
  hideText?: boolean;
  className?: string;
}

export function ProgressBar({ value, max, label, hideText = false, className = '' }: Props) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  const done = max > 0 && value >= max;
  return (
    <span className={`flex items-center gap-3 ${className}`}>
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} van ${max}`}
        className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-line"
      >
        <span
          className={`block h-full origin-left rounded-full ${done ? 'bg-ok' : 'bg-prose'}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </span>
      {!hideText && (
        <span aria-hidden="true" className={`shrink-0 text-small ${done ? 'text-ok' : 'text-muted'}`}>
          {value} van {max}
        </span>
      )}
    </span>
  );
}
