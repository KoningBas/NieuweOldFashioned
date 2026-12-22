// Title, actions and content of one screen. AppShell puts the navigation
// around it.

import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '../ui/PageHeader';
import { MANAGE_PLACES, isUnder } from './places';

interface Props {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
}

export function AdminLayout({ children, back, ...header }: Props) {
  const { pathname } = useLocation();
  // The sidebar lists the parts of Beheer; below that width they need a way back.
  const partOfManage = MANAGE_PLACES.some((p) => isUnder(pathname, p.to));
  return (
    <>
      <PageHeader {...header} back={back ?? (partOfManage ? { to: '/beheer', label: 'Beheer', narrowOnly: true } : undefined)} />
      {children}
    </>
  );
}
