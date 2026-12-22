// The app's five places, in the same order at every width.

import {
  IconCalendar, IconChecklist, IconClock, IconCrate, IconGlass, IconInbox, IconPackage, IconSettings,
  IconSliders, IconSun,
} from '../components/icons';
import type { IconType } from '../ui/Button';

interface Place {
  to: string;
  label: string;
  icon: IconType;
}

export const PLACES: Place[] = [
  { to: '/', label: 'Vandaag', icon: IconSun },
  { to: '/aanvragen', label: 'Aanvragen', icon: IconInbox },
  { to: '/agenda', label: 'Agenda', icon: IconCalendar },
  { to: '/paklijsten', label: 'Inpakken', icon: IconChecklist },
  { to: '/beheer', label: 'Beheer', icon: IconSliders },
];

export const MANAGE_PLACES: (Place & { about: string })[] = [
  { to: '/packages', label: 'Pakketten', icon: IconPackage, about: 'Prijzen, tekst en paklijst' },
  { to: '/cocktails', label: 'Cocktailkaart', icon: IconGlass, about: 'Cocktails en hun recepten' },
  { to: '/basisuitrusting', label: 'Basisuitrusting', icon: IconCrate, about: 'Gaat mee naar elke klus' },
  { to: '/openingstijden', label: 'Openingstijden', icon: IconClock, about: 'Dagen en tijden dat je open bent' },
  { to: '/settings', label: 'Instellingen', icon: IconSettings, about: 'Bedrijfsgegevens en tarieven' },
];

export const isUnder = (path: string, to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));

/** The place a screen belongs to; the parts of Beheer keep their own address. */
export function currentPlace(path: string): string | undefined {
  if (MANAGE_PLACES.some((p) => isUnder(path, p.to))) return '/beheer';
  return PLACES.find((p) => isUnder(path, p.to))?.to;
}
