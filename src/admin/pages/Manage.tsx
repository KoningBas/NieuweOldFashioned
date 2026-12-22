// The parts of the app you need now and then, plus the app's own settings.

import { useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { IconInstall, IconLogout, IconShare } from '../components/icons';
import { AdminLayout } from '../layout/AdminLayout';
import { MANAGE_PLACES } from '../layout/places';
import { install, useInstallState } from '../lib/install';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../theme';
import { Button } from '../ui/Button';
import { List, ListRow } from '../ui/List';
import { Segmented } from '../ui/Segmented';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Automatisch' },
  { value: 'light', label: 'Licht' },
  { value: 'dark', label: 'Donker' },
];

export function Manage() {
  const { signOut } = useAuth();
  const theme = useThemeChoice();
  const [leaving, setLeaving] = useState(false);

  return (
    <AdminLayout title="Beheer">
      <div className="flex max-w-2xl flex-col gap-8">
        <List label="Onderdelen">
          {MANAGE_PLACES.map(({ to, label, icon: Icon, about }) => (
            <ListRow key={to} to={to} title={label} meta={about} leading={<Icon size={22} className="text-prose" />} />
          ))}
        </List>

        <Group title="Weergave" text="Automatisch volgt je telefoon of computer.">
          <Segmented label="Weergave" value={theme} onChange={setThemeChoice} options={THEMES} className="w-full sm:w-fit" />
        </Group>

        <InstallGroup />

        <Button
          className="self-start"
          icon={IconLogout}
          busy={leaving}
          onClick={() => { setLeaving(true); void signOut().finally(() => setLeaving(false)); }}
        >
          Uitloggen
        </Button>
      </div>
    </AdminLayout>
  );
}

function Group({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <section>
      <h2 className="text-title">{title}</h2>
      <div className="mb-3 mt-1 text-body text-prose">{text}</div>
      {children}
    </section>
  );
}

function InstallGroup() {
  const state = useInstallState();
  if (state === 'prompt') {
    return (
      <Group title="App installeren" text="Zet de app op je beginscherm. Hij opent dan zonder browserbalk.">
        <Button icon={IconInstall} onClick={() => void install()}>Installeren</Button>
      </Group>
    );
  }
  if (state === 'ios') {
    return (
      <Group
        title="App installeren"
        text={
          <>
            Tik in je browser op <IconShare size={18} className="inline align-text-bottom" /> <strong className="font-medium text-ink">Deel</strong> en
            kies <strong className="font-medium text-ink">Zet op beginscherm</strong>. De app opent dan zonder browserbalk.
          </>
        }
      />
    );
  }
  return null;
}
