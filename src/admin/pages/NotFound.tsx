import { AdminLayout } from '../layout/AdminLayout';
import { Button } from '../ui/Button';

export function NotFound() {
  return (
    <AdminLayout title="Niet gevonden">
      <p className="mb-4 max-w-prose text-body text-prose">Op dit adres staat geen scherm. Misschien is de link verouderd.</p>
      <Button to="/">Naar Vandaag</Button>
    </AdminLayout>
  );
}
