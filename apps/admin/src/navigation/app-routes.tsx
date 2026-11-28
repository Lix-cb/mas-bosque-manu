import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';

import { AdminShell } from '../components/admin-shell';
import { useSession } from '../hooks/use-session';
import { ContentPage } from '../pages/content';
import { DashboardPage } from '../pages/dashboard';
import { ErrorPage, NotFoundPage } from '../pages/error';
import { IncidentDetailPage } from '../pages/incident-detail';
import { IncidentsPage } from '../pages/incidents';
import { LocationsPage } from '../pages/locations';
import { LoginPage } from '../pages/login';
import { ReportsPage } from '../pages/reports';
import { RescuersPage } from '../pages/rescuers';
import { SettingsPage } from '../pages/settings';

/**
 * Route tree of the admin panel:
 *   access   A01 → A02
 *   menu     A02 ↔ A03 / A04 / A05 / A06 / A07 / A08
 *   errors   A03–A08 → A09, and A09 → previous section or A02
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LoginGate />} />
      <Route element={<RequireSession />}>
        <Route element={<AdminShell />}>
          <Route path="/panel" element={<DashboardPage />} />
          <Route path="/incidentes" element={<IncidentsPage />} />
          <Route path="/incidentes/:id" element={<IncidentDetailPage />} />
          <Route path="/rescatistas" element={<RescuersPage />} />
          <Route path="/mapas" element={<LocationsPage />} />
          <Route path="/contenido" element={<ContentPage />} />
          <Route path="/reportes" element={<ReportsPage />} />
          <Route path="/configuracion" element={<SettingsPage />} />
          <Route path="/error" element={<ErrorPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

/** A01. Skips straight to the dashboard when a session is already open. */
function LoginGate() {
  const { state } = useSession();
  const location = useLocation();
  if (state === 'activa') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/' ? from : '/panel'} replace />;
  }
  if (state === 'restaurando') return <SessionCheck />;
  return <LoginPage />;
}

/**
 * Keeps the panel behind A01. This guard only decides what to draw: every API call
 * is authorized again on the server with the session token and the account role.
 */
function RequireSession() {
  const { state } = useSession();
  const location = useLocation();
  if (state === 'restaurando') return <SessionCheck />;
  if (state !== 'activa') return <Navigate to="/" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function SessionCheck() {
  return (
    <p role="status" style={{ padding: 32, color: 'var(--text-secondary)' }}>
      Verificando la sesión…
    </p>
  );
}
