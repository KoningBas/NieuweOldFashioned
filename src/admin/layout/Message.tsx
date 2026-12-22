import type { ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  /** Without the shell around it: before login, or when the app itself broke. */
  fullPage?: boolean;
}

/** One message that takes the place of a screen. */
export function Message({ title, children, action, fullPage = false }: Props) {
  const content = (
    <div role="alert" className="max-w-md">
      <h1 tabIndex={-1} className="text-heading outline-none">{title}</h1>
      <div className="mt-2 text-body text-prose">{children}</div>
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
  if (!fullPage) return content;
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <p className="mb-8 font-heading text-heading font-semibold">The Old Fashioned</p>
        {content}
      </div>
    </main>
  );
}
