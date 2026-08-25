import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { Login } from './auth/Login';
import { Overview } from './pages/Overview';
import { Requests } from './pages/Requests';
import { RequestDetail } from './pages/RequestDetail';
import { Agenda } from './pages/Agenda';
import { PackingLists } from './pages/PackingLists';
import { Invoices } from './pages/Invoices';
import { PrintDocument } from './pages/PrintDocument';
import { ServicePackages } from './pages/ServicePackages';
import { CocktailMenu } from './pages/CocktailMenu';
import { Availability } from './pages/Availability';
import { ServiceSettings } from './pages/ServiceSettings';

function Gate() {
  const { status, signOut } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-gold motion-reduce:animate-none" role="status" aria-label="Laden" />
      </div>
    );
  }
  if (status === 'signed-out') {
    return <Login />;
  }
  if (status === 'unauthorized') {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-line bg-surface-elevated p-8 text-center shadow-pop">
          <p className="text-[0.9375rem] leading-relaxed text-muted">Je bent ingelogd, maar je bent niet geautoriseerd als beheerder.</p>
          <button
            onClick={() => signOut()}
            className="h-11 rounded-lg border border-line-strong px-6 text-[0.9375rem] text-white transition-colors duration-200 hover:border-gold/50 hover:text-gold-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
          >
            Uitloggen
          </button>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter basename="/admin">
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/aanvragen" element={<Requests />} />
        <Route path="/aanvragen/:id" element={<RequestDetail />} />
        {/* Old bookmarks keep working */}
        <Route path="/quotes" element={<Navigate to="/aanvragen" replace />} />
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/paklijsten" element={<PackingLists />} />
        <Route path="/facturen" element={<Invoices />} />
        <Route path="/print/offerte/:id" element={<PrintDocument kind="quote" />} />
        <Route path="/print/factuur/:id" element={<PrintDocument kind="invoice" />} />
        <Route path="/packages" element={<ServicePackages />} />
        <Route path="/cocktails" element={<CocktailMenu />} />
        <Route path="/openingstijden" element={<Availability />} />
        {/* Blocking dates now happens inside the agenda */}
        <Route path="/blocked-dates" element={<Navigate to="/agenda" replace />} />
        <Route path="/settings" element={<ServiceSettings />} />
      </Routes>
    </BrowserRouter>
  );
}

export function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
