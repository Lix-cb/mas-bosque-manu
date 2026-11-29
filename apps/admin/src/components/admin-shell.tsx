import { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';

import logoLight from '../assets/brand/logo-mbm-light.png';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import type { Dashboard, Incident, StaffMember } from '../types/models';
import { AlertTriangle, Icon, Search, type IconName } from './icons';
import { Toast } from './ui';
import styles from './layout.module.css';

/**
 * Shell of A02–A09: the obsidian rail with the sections, the light top bar (search,
 * alerts, account) and the content on jal. From 1200 px the rail shows its labels and
 * the «Prueba local» plate; between 900 and 1199 px it keeps only the icons and the top
 * bar carries the plate; below 900 px it becomes a drawer.
 */

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/panel', label: 'Panel general', icon: 'home' },
  { to: '/incidentes', label: 'Incidentes', icon: 'bell' },
  { to: '/rescatistas', label: 'Rescatistas', icon: 'team' },
  { to: '/mapas', label: 'Mapas y puntos', icon: 'map' },
  { to: '/contenido', label: 'Contenido', icon: 'book' },
  { to: '/reportes', label: 'Reportes', icon: 'chart' },
  { to: '/configuracion', label: 'Configuración', icon: 'gear' },
];

export function AdminShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, toast, clearToast } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const needle = normalize(query);
  // Incidents are searched on the server; the staff list is small and loaded once.
  const incidentSearch = useApi<{ items: Incident[] }>(
    needle.length >= 2 ? `/incidents?q=${encodeURIComponent(query.trim())}&order=recientes&limit=6` : null,
  );
  const staff = useApi<{ items: StaffMember[] }>('/admin/staff');
  // The bell counts the open incidents nobody has taken.
  const overview = useApi<Dashboard>('/admin/dashboard', 30_000);
  const unassigned = overview.data?.kpis.unassigned ?? 0;

  // Close the drawer and clear the search when the route changes. Adjusting state
  // during render avoids the extra render pass a useEffect would cause.
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
    setQuery('');
  }

  const results = useMemo(() => {
    if (needle.length < 2) return [];
    const incidentHits = (incidentSearch.data?.items ?? []).map((incident) => ({
      key: incident.folio,
      label: incident.folio,
      detail: incident.title,
      meta: `Incidente en ${incident.zoneLabel}`,
      to: `/incidentes/${incident.folio}`,
    }));
    const staffHits = (staff.data?.items ?? [])
      .filter((member) => [member.displayName, member.email, member.teamName ?? ''].some((field) => normalize(field).includes(needle)))
      .map((member) => ({
        key: String(member.id),
        label: member.displayName,
        detail: member.teamName ?? 'Sin equipo',
        meta: 'Personal',
        to: '/rescatistas',
      }));
    return [...incidentHits, ...staffHits].slice(0, 8);
  }, [incidentSearch.data, needle, staff.data]);

  const initials = (profile?.displayName ?? 'AD')
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toLocaleUpperCase('es-MX');

  return (
    <div className={styles.shell}>
      <aside className={`${styles.rail} ${menuOpen ? styles.railOpen : ''}`} aria-label="Navegación principal">
        <div className={styles.brand}>
          <img src={logoLight} alt="" className={styles.brandLogo} width={88} height={88} />
          <span className={styles.brandMonogram} aria-hidden>
            MBM
          </span>
          <div className={styles.brandText}>
            <div className={styles.brandName}>Más Bosque Manu</div>
            <div className={styles.brandRole}>Administración del parque</div>
          </div>
        </div>

        <nav className={styles.nav}>
          {NAV.map(({ to, label, icon }) => (
            <NavLink key={to} to={to} title={label} className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}>
              <Icon name={icon} size={20} />
              <span className={styles.navLabel}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.testPlate}>
          <div className={styles.testTitle}>
            <AlertTriangle size={16} />
            Prueba local
          </div>
          <div className={styles.testDetail}>Datos del servidor del parque, sin conexión al 911</div>
        </div>
      </aside>

      {menuOpen ? <div className={styles.scrim} onClick={() => setMenuOpen(false)} role="presentation" /> : null}

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Abrir el menú lateral"
            aria-expanded={menuOpen}
          >
            <Icon name="menu" size={22} />
          </button>

          <div className={styles.search}>
            <Search size={18} />
            <input
              className={styles.searchInput}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar folio, lugar o rescatista"
              aria-label="Buscar incidentes o rescatistas"
            />
          </div>

          <div className={styles.topbarSpacer} />

          <div className={styles.testChip} aria-label="Prueba local: datos del servidor del parque, sin conexión al 911">
            <AlertTriangle size={15} />
            Prueba local
          </div>

          <button
            type="button"
            className={styles.iconButton}
            onClick={() => navigate('/incidentes')}
            aria-label={unassigned > 0 ? `Incidentes: ${unassigned} sin asignar` : 'Ver incidentes'}
          >
            <Icon name="bell" size={22} />
            {unassigned > 0 ? <span className={styles.badge}>{unassigned > 9 ? '9+' : unassigned}</span> : null}
          </button>
          <button
            type="button"
            className={styles.avatar}
            onClick={() => navigate('/configuracion')}
            aria-label={`Cuenta: ${profile?.displayName ?? 'administración'}`}
            title={profile?.email}
          >
            {initials}
          </button>

          {query.trim().length >= 2 ? (
            <div className={styles.searchResults} role="listbox" aria-label="Resultados de búsqueda">
              {results.length === 0 ? (
                <p className={styles.searchEmpty}>{incidentSearch.loading ? 'Buscando…' : 'Sin coincidencias.'}</p>
              ) : (
                results.map((result) => (
                  <button
                    key={`${result.meta}-${result.key}`}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className={styles.searchResult}
                    onClick={() => navigate(result.to)}
                  >
                    <span className={styles.searchResultLabel}>
                      {result.label}
                      <span className={styles.searchResultDetail}>{result.detail}</span>
                    </span>
                    <span className={styles.searchResultMeta}>{result.meta}</span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>

      {toast ? <Toast message={toast} onClose={clearToast} /> : null}
    </div>
  );
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es-MX')
    .trim();
}
