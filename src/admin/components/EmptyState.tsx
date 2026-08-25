// One shape for "there is nothing here yet" across the admin: an icon disc,
// a line of prose, and room around both. Panels that hold nothing used to be
// as tall and as loud as panels that hold a week of work.

import type { ComponentType, ReactNode, SVGProps } from 'react';

type IconType = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

interface Props {
  icon: IconType;
  /** 'ok' for a cleared list, 'quiet' for a list that simply has no rows. */
  tone?: 'ok' | 'quiet';
  children: ReactNode;
}

export function EmptyState({ icon: Icon, tone = 'quiet', children }: Props) {
  const disc =
    tone === 'ok'
      ? 'bg-ok/12 text-ok ring-1 ring-inset ring-ok/25'
      : 'bg-white/[0.05] text-muted ring-1 ring-inset ring-line-strong';

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface-elevated px-6 py-7 text-center shadow-panel">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full ${disc}`}>
        <Icon size={20} />
      </span>
      <p className="max-w-[48ch] text-[0.9375rem] leading-relaxed text-muted">{children}</p>
    </div>
  );
}
