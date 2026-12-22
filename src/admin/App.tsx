import { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Routes, Route, useSearchParams } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider';
import { DemoBar } from '../demo/DemoBar';
import { ReadOnly } from '../demo/ReadOnly';
import { AppShell } from './layout/AppShell';
import { ErrorBoundary } from './layout/ErrorBoundary';
import { Gate } from './layout/Gate';
import { Agenda } from './pages/Agenda';
import { Availability } from './pages/Availability';
import { BaseKit } from './pages/BaseKit';
import { CocktailMenu } from './pages/CocktailMenu';
import { Manage } from './pages/Manage';
import { NotFound } from './pages/NotFound';
import { PackingLists } from './pages/PackingLists';
import { PrintQuote } from './pages/PrintQuote';
import { RequestDetail } from './pages/RequestDetail';
import { Requests } from './pages/Requests';
import { ServicePackages } from './pages/ServicePackages';
import { ServiceSettings } from './pages/ServiceSettings';
import { Today } from './pages/Today';
import { FloatHost } from './ui/FloatHost';
import { LostWork } from './ui/LostWork';
import { ToastProvider } from './ui/Toast';

/** The base kit used to be a tab here; it has its own screen now. */
function Packing() {
  const [params] = useSearchParams();
  return params.get('tab') === 'basis' ? <Navigate to="/basisuitrusting" replace /> : <PackingLists />;
}

export function App() {
  // A new key starts AuthProvider over, which is the only way to have it look
  // at the session again.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return (
    <ErrorBoundary fullPage>
      <AuthProvider key={attempt}>
        <Gate onRetry={retry}>
          <FloatHost>
            <ToastProvider>
              <LostWork />
              <ReadOnly />
              <BrowserRouter basename="/admin">
                <Routes>
                  <Route element={<AppShell />}>
                    <Route path="/" element={<Today />} />
                    <Route path="/aanvragen" element={<Requests />} />
                    <Route path="/aanvragen/:id" element={<RequestDetail />} />
                    <Route path="/agenda" element={<Agenda />} />
                    <Route path="/paklijsten" element={<Packing />} />
                    <Route path="/beheer" element={<Manage />} />
                    <Route path="/packages" element={<ServicePackages />} />
                    <Route path="/cocktails" element={<CocktailMenu />} />
                    <Route path="/basisuitrusting" element={<BaseKit />} />
                    <Route path="/openingstijden" element={<Availability />} />
                    <Route path="/settings" element={<ServiceSettings />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                  <Route path="/print/offerte/:id" element={<PrintQuote />} />
                  {/* Old bookmarks. Invoicing left this app; blocking a day
                      happens in the agenda. */}
                  <Route path="/quotes" element={<Navigate to="/aanvragen" replace />} />
                  <Route path="/facturen" element={<Navigate to="/aanvragen" replace />} />
                  <Route path="/blocked-dates" element={<Navigate to="/agenda" replace />} />
                </Routes>
              </BrowserRouter>
            </ToastProvider>
          </FloatHost>
        </Gate>
        <DemoBar />
      </AuthProvider>
    </ErrorBoundary>
  );
}
