import { PackingTemplateEditor } from '../components/PackingTemplateEditor';
import { AdminLayout } from '../layout/AdminLayout';
import { SaveStatusProvider } from '../lib/saveState';
import { SaveIndicator } from '../ui/SaveIndicator';

/** What goes into the van on every job, whatever the package. */
export function BaseKit() {
  return (
    <SaveStatusProvider>
      <AdminLayout title="Basisuitrusting">
        <PackingTemplateEditor packageId={null} packageName="Basisuitrusting op locatie" />
        <SaveIndicator />
      </AdminLayout>
    </SaveStatusProvider>
  );
}
