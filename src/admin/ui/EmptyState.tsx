import type { ReactNode } from 'react';
import type { IconType } from './Button';

interface Props {
  title: string;
  /** What will show up here, or what to do next. */
  children?: ReactNode;
  icon?: IconType;
  action?: ReactNode;
}

export function EmptyState({ title, children, icon: Icon, action }: Props) {
  return (
    <div className="flex flex-col items-start gap-1 rounded-card border border-line px-4 py-5 md:px-6">
      <p className="flex items-center gap-2 text-body font-medium text-ink">
        {Icon && <Icon size={20} className="shrink-0 text-muted" />}{title}
      </p>
      {children && <div className="max-w-prose text-body text-prose">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
