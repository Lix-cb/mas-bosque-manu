import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import { IncidentChart } from '../components/incident-chart';
import { Diamond, Icon, Inbox, type IconName } from '../components/icons';
import { LeafletMap, type MapPin } from '../components/leaflet-map';
import { Button, Card, EmptyState, PageHead } from '../components/ui';
import { INCIDENT_COLOR, KIND_COLOR } from '../constants/map-colors';
import { PRIORITY_LABEL, STATUS_LABEL, formatTime } from '../constants/incident-status';
import { useApi } from '../hooks/use-api';
import type { CatalogRelease, Dashboard, Incident, IncidentDetail, IncidentPriority, IncidentStatus, Point, Team, Trail } from '../types/models';
import styles from './dashboard.module.css';

const CYCLE: IncidentStatus[] = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'];

const TEAM_STATE: Record<Team['availability'], { label: string; tone: 'ok' | 'busy' | 'off' }> = {
  en_linea: { label: 'En línea', tone: 'ok' },
  ocupado: { label: 'Ocupado', tone: 'busy' },
  inactivo: { label: 'Inactivo', tone: 'off' },
  gestion: { label: 'Gestión', tone: 'off' },
};

/**
 * A02 · Panel general. The incident nobody has taken comes first, in the lava field,
 * before any figure; then the four figures, the open incidents with the response cycle
 * of the selected one, the operational map, the teams and the published map version.
 * Every number comes from the server and the page refreshes every few seconds.
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const { data, error, loadedAt, reload } = useApi<Dashboard>('/admin/dashboard', 8_000);
  const openQuery = useApi<{ items: Incident[] }>('/incidents?status=abiertos&order=prioridad&limit=50', 8_000);
  const teamsQuery = useApi<{ items: Team[] }>('/admin/teams', 15_000);
  const catalog = useApi<{ trails: Trail[]; points: Point[]; release?: CatalogRelease }>('/admin/catalog', 30_000);
  const geo = useApi<unknown>('/public/geo');
  const [selectedFolio, setSelectedFolio] = useState<string | null>(null);

  const open = openQuery.data?.items ?? [];
  const waiting = open.filter((incident) => !incident.assignee);
  const alert = waiting[0] ?? null;
  const selected = open.find((incident) => incident.folio === selectedFolio) ?? alert ?? open[0] ?? null;
  const detail = useApi<{ incident: IncidentDetail }>(selected ? `/incidents/${encodeURIComponent(selected.folio)}` : null, 8_000);

  if (!data) {
    return (
      <>
        <PageHead title="Panel general" subtitle="Incidentes, equipos y mapa del parque" />
        <Card>
          {error ? (
            <EmptyState
              icon={<Inbox size={36} />}
              title="No se pudo cargar el panel"
              body={error.message}
              action={<Button onClick={() => void reload()}>Reintentar</Button>}
            />
          ) : (
            <p className={styles.muted}>Cargando datos del servidor…</p>
          )}
        </Card>
      </>
    );
  }

  const { kpis, services } = data;
  const dataAt = error ? formatTime(loadedAt) : null;
  const today = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const oldest = [...open].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))[0];
  const drafts =
    (catalog.data?.points ?? []).filter((point) => point.status === 'borrador').length +
    (catalog.data?.trails ?? []).filter((trail) => trail.status === 'borrador').length;
  const release = catalog.data?.release ?? null;
  const teams = (teamsQuery.data?.items ?? []).filter((team) => team.isActive);

  const pins: MapPin[] = [
    ...(catalog.data?.points ?? []).flatMap((point) =>
      point.status === 'publicado' && point.latitude !== null && point.longitude !== null
        ? [{ id: `point:${point.id}`, lat: point.latitude, lng: point.longitude, label: point.name, color: KIND_COLOR[point.kind], size: 6 }]
        : [],
    ),
    ...open.flatMap((incident) =>
      incident.location
        ? [
            {
              id: incident.folio,
              lat: incident.location.latitude,
              lng: incident.location.longitude,
              label: `${incident.folio}: ${incident.title}`,
              color: INCIDENT_COLOR,
              size: incident.folio === selected?.folio ? 11 : 8,
            },
          ]
        : [],
    ),
  ];
  const located = open.filter((incident) => incident.location).length;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <h1 className={styles.title}>Panel general</h1>
          <p className={styles.date}>{`${capitalize(today)}, ${formatTime(loadedAt)}`}</p>
        </div>
        {dataAt ? null : (
          <p className={styles.server}>
            <Icon
              name={services.database === 'ok' ? 'confirmed' : 'error'}
              size={18}
              color={services.database === 'ok' ? 'var(--thermal)' : 'var(--lava-text)'}
            />
            {services.database === 'ok'
              ? `Servidor del parque en línea, base de datos a ${services.databaseLatencyMs} ms`
              : 'La base de datos no responde'}
          </p>
        )}
      </header>

      {dataAt ? (
        <div className={styles.stale} role="status">
          <Icon name="server" size={28} />
          <div className={styles.staleText}>
            <strong>{`Sin conexión con el servidor del parque desde las ${dataAt}`}</strong>
            <span>Las cifras, el mapa y la lista no cambian hasta que vuelva la conexión.</span>
          </div>
          <Button kind="secondary" onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {alert ? (
        <div className={styles.alert} role="status">
          <div className={styles.alertSign} aria-hidden>
            <Icon name="alert" size={26} color="var(--on-lava)" strokeWidth={2.4} />
          </div>
          <div className={styles.alertText}>
            <strong className={styles.alertTitle}>{`${alert.folio} sin asignar desde las ${formatTime(alert.receivedAt)}`}</strong>
            <span>
              {[
                alert.title,
                alert.zoneLabel,
                `prioridad ${PRIORITY_LABEL[alert.priority].toLocaleLowerCase('es-MX')}`,
                alert.location?.accuracyM != null ? `GPS ±${Math.round(alert.location.accuracyM)} m` : null,
              ]
                .filter(Boolean)
                .join(', ')}
            </span>
            {dataAt ? <strong>{`Dato de las ${dataAt}. Para asignar hace falta conexión.`}</strong> : null}
            {waiting.length > 1 ? <span>{`Hay ${waiting.length - 1} más sin equipo en la lista de abajo.`}</span> : null}
          </div>
          <button
            type="button"
            className={styles.alertAction}
            disabled={Boolean(dataAt)}
            onClick={() => navigate(`/incidentes/${alert.folio}`)}
            aria-label={dataAt ? 'Asignar equipo: no disponible sin conexión con el servidor' : `Asignar equipo a ${alert.folio}`}
          >
            Asignar equipo
          </button>
        </div>
      ) : null}

      <section className={styles.figures} aria-label={dataAt ? `Cifras de las ${dataAt}` : 'Cifras de hoy'}>
        {dataAt ? (
          <p className={styles.figuresStale}>
            <Diamond size={10} fill="var(--sulfur)" stroke="var(--sulfur-text)" />
            {`Cifras de las ${dataAt}, sin actualizar`}
          </p>
        ) : null}
        <div className={styles.figureRow}>
          <Figure
            icon="bell"
            value={String(kpis.openIncidents)}
            label="incidentes abiertos"
            detail={oldest ? `el más antiguo desde las ${formatTime(oldest.receivedAt)}` : 'ninguno abierto'}
          />
          <Figure
            icon="alert"
            value={String(kpis.unassigned)}
            label="sin asignar"
            detail={kpis.unassigned > 0 ? 'necesitan un equipo' : 'todos tienen equipo'}
            urgent={kpis.unassigned > 0}
          />
          <Figure icon="doc" value={String(kpis.last24h)} label="recibidos en las últimas 24 h" detail="de visitantes y del panel" />
          <Figure
            icon="team"
            value={`${kpis.availableRescuers} de ${kpis.activeRescuers}`}
            label="rescatistas en turno"
            detail="cuentas activas en el sistema"
          />
        </div>
      </section>

      <div className={styles.grid}>
        <Panel
          title="Incidentes abiertos"
          className={styles.register}
          aside={<span className={styles.aside}>{dataAt ? `Datos de las ${dataAt}` : 'Por prioridad'}</span>}
        >
          {open.length === 0 ? (
            <p className={styles.empty}>No hay incidentes abiertos.</p>
          ) : (
            <>
              <RegisterTable
                incidents={open}
                selected={selected?.folio ?? null}
                onSelect={setSelectedFolio}
                onOpen={(folio) => navigate(`/incidentes/${folio}`)}
              />
              <RegisterList incidents={open} selected={selected?.folio ?? null} onOpen={(folio) => navigate(`/incidentes/${folio}`)} />
            </>
          )}
          {selected ? (
            <div className={styles.cycle} role="region" aria-label={`Ciclo de respuesta de ${selected.folio}`}>
              <div className={styles.cycleHead}>
                <h3 className={styles.cycleTitle}>{`Ciclo de respuesta de ${selected.folio}`}</h3>
                <span className={styles.aside}>{selected.title}</span>
              </div>
              <Cycle incident={selected} detail={detail.data?.incident ?? null} />
            </div>
          ) : null}
        </Panel>

        <Panel title="Mapa operativo" className={styles.map} aside={<span className={styles.aside}>Caminos OSM sin validar</span>}>
          <div className={styles.mapFrame}>
            <LeafletMap geo={geo.data ?? null} pins={pins} height={420} label="Mapa con los incidentes abiertos y los puntos publicados del parque" />
          </div>
          <div className={styles.legend}>
            <LegendDot color={INCIDENT_COLOR} label="Incidente" />
            <LegendDot color={KIND_COLOR.kit} label="Kit y auxilio" />
            <LegendDot color={KIND_COLOR.riesgo} label="Zona de riesgo" />
            <LegendDot color={KIND_COLOR.senal} label="Acceso y señal" />
            <span className={styles.legendNote}>
              {open.length > located
                ? `${open.length - located} ${open.length - located === 1 ? 'incidente sin GPS no aparece' : 'incidentes sin GPS no aparecen'} en el mapa.`
                : 'Todos los incidentes abiertos tienen GPS.'}
            </span>
          </div>
        </Panel>

        <Panel title="Equipos" className={styles.teams}>
          {teams.length === 0 ? (
            <p className={styles.empty}>Sin datos de equipos.</p>
          ) : (
            <ul className={styles.teamList}>
              {teams.map((team) => {
                const state = TEAM_STATE[team.availability];
                return (
                  <li key={team.id} className={styles.team}>
                    <span className={`${styles.teamMark} ${styles[`teamMark_${state.tone}`]}`} aria-hidden />
                    <span className={styles.teamName}>{team.name}</span>
                    <span className={styles.teamMeta}>
                      {`${state.label}, ${team.openIncidents} ${team.openIncidents === 1 ? 'abierto' : 'abiertos'}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Mapa publicado" className={styles.release}>
          <div className={styles.releaseBody}>
            <p className={styles.releaseLine}>
              {release?.publishedAt
                ? `Versión ${release.version.slice(0, 7)}, publicada el ${new Date(release.publishedAt).toLocaleDateString('es-MX', {
                    day: 'numeric',
                    month: 'short',
                  })} a las ${formatTime(release.publishedAt)}`
                : 'Todavía no hay una versión publicada.'}
            </p>
            <div className={styles.releaseDrafts}>
              {drafts > 0 ? <Diamond size={10} fill="var(--sulfur)" stroke="var(--sulfur-text)" /> : null}
              <span className={styles.releaseDraftText}>
                {drafts > 0
                  ? `${drafts} ${drafts === 1 ? 'borrador sin publicar' : 'borradores sin publicar'} en Mapas y puntos`
                  : 'Sin borradores pendientes'}
              </span>
              <Button kind="secondary" onClick={() => navigate('/mapas')}>
                {drafts > 0 ? 'Revisar borradores' : 'Abrir Mapas y puntos'}
              </Button>
            </div>
          </div>
        </Panel>

        <section className={`${styles.panel} ${styles.chart}`} aria-label="Incidentes por mes">
          <IncidentChart data={data.monthly} title="Incidentes por mes" showDemoTag={false} />
        </section>
      </div>
    </div>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('es-MX') + text.slice(1);
}

function Panel({ title, aside, className, children }: { title: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`${styles.panel} ${className ?? ''}`} aria-label={title}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Figure({ icon, value, label, detail, urgent = false }: { icon: IconName; value: string; label: string; detail: string; urgent?: boolean }) {
  return (
    <div className={styles.figure}>
      <div className={styles.figureTop}>
        <span className={`${styles.figurePlate} ${urgent ? styles.figurePlateUrgent : ''}`} aria-hidden>
          <Icon name={icon} size={17} color={urgent ? 'var(--on-lava)' : 'var(--on-obsidian)'} />
        </span>
        <span className={`${styles.figureValue} ${urgent ? styles.figureValueUrgent : ''}`}>{value}</span>
      </div>
      <span className={styles.figureLabel}>{label}</span>
      <span className={styles.figureDetail}>{detail}</span>
    </div>
  );
}

const PRIORITY_SIZE: Record<IncidentPriority, number> = { alta: 16, media: 13, baja: 11 };

/** Priority mark: a diamond sized by priority, lava for high, sulfur for medium, ink for low. */
function PriorityMark({ priority }: { priority: IncidentPriority }) {
  const fill = priority === 'alta' ? 'var(--lava)' : priority === 'media' ? 'var(--sulfur)' : 'var(--ink-3)';
  return (
    <span className={styles.priorityMark} title={`Prioridad ${PRIORITY_LABEL[priority].toLocaleLowerCase('es-MX')}`}>
      <Diamond size={PRIORITY_SIZE[priority]} fill={fill} stroke={priority === 'media' ? 'var(--sulfur-text)' : undefined} />
    </span>
  );
}

function RegisterTable({
  incidents,
  selected,
  onSelect,
  onOpen,
}: {
  incidents: Incident[];
  selected: string | null;
  onSelect: (folio: string) => void;
  onOpen: (folio: string) => void;
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.colMark}>
              <span className="sr-only">Prioridad</span>
            </th>
            <th>Folio</th>
            <th>Incidente</th>
            <th className={styles.colPlace}>Lugar</th>
            <th>Estado</th>
            <th className={styles.colTime}>Recibido</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => {
            const on = incident.folio === selected;
            return (
              <tr
                key={incident.folio}
                className={on ? styles.rowSelected : undefined}
                aria-selected={on}
                onClick={() => onSelect(incident.folio)}
              >
                <td className={styles.colMark}>
                  <PriorityMark priority={incident.priority} />
                </td>
                <td>
                  <button type="button" className={styles.folio} onClick={() => onOpen(incident.folio)}>
                    {incident.folio}
                  </button>
                </td>
                <td>
                  <span className={styles.cellStrong}>{incident.title}</span>
                  <span className={styles.cellSecond}>
                    {`Prioridad ${PRIORITY_LABEL[incident.priority].toLocaleLowerCase('es-MX')}`}
                    <span className={styles.inlinePlace}>{`, ${incident.zoneLabel}`}</span>
                  </span>
                </td>
                <td className={styles.colPlace}>{incident.zoneLabel}</td>
                <td>
                  <span className={styles.cellStrong}>{STATUS_LABEL[incident.status]}</span>
                  <span className={incident.assignee ? styles.cellSecond : styles.cellUnassigned}>
                    {incident.assignee ? incident.assignee.teamName ?? incident.assignee.displayName : 'Sin asignar'}
                  </span>
                </td>
                <td className={styles.colTime}>{formatTime(incident.receivedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RegisterList({ incidents, selected, onOpen }: { incidents: Incident[]; selected: string | null; onOpen: (folio: string) => void }) {
  return (
    <ul className={styles.list}>
      {incidents.map((incident) => (
        <li key={incident.folio}>
          <button
            type="button"
            className={`${styles.listRow} ${incident.folio === selected ? styles.rowSelected : ''}`}
            onClick={() => onOpen(incident.folio)}
          >
            <PriorityMark priority={incident.priority} />
            <span className={styles.listText}>
              <span className={styles.cellStrong}>{incident.folio}</span>
              <span className={styles.listTitle}>{incident.title}</span>
              <span className={styles.cellSecond}>{incident.zoneLabel}</span>
              <span className={incident.assignee ? styles.cellSecond : styles.cellUnassigned}>
                {`${STATUS_LABEL[incident.status]}, ${incident.assignee ? incident.assignee.teamName ?? incident.assignee.displayName : 'sin asignar'}`}
              </span>
            </span>
            <span className={styles.listTime}>{formatTime(incident.receivedAt)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Response cycle on one baseline with equal steps. Reached steps are ink; the current
 * one is sulfur; the next is only outlined, because the server has not confirmed it.
 */
function Cycle({ incident, detail }: { incident: Incident; detail: IncidentDetail | null }) {
  const timeOf = (status: IncidentStatus): string | null => {
    if (status === 'nueva') return incident.receivedAt;
    return detail?.events.find((event) => event.toStatus === status)?.createdAt ?? (status === 'recibido' ? incident.acceptedAt : null);
  };
  const currentIndex = CYCLE.indexOf(incident.status);
  return (
    <ol className={styles.steps}>
      {CYCLE.map((status, index) => {
        const done = index <= currentIndex;
        const current = index === currentIndex;
        const next = index === currentIndex + 1;
        const time = done ? timeOf(status) : null;
        return (
          <li
            key={status}
            className={[styles.step, done && styles.stepDone, current && styles.stepCurrent, next && styles.stepNext].filter(Boolean).join(' ')}
          >
            <span className={styles.stepTrack}>
              <span className={styles.stepMark}>{done ? <Icon name="check" size={14} strokeWidth={2.6} /> : null}</span>
              {index < CYCLE.length - 1 ? <span className={styles.stepLine} /> : null}
            </span>
            <span className={styles.stepLabel}>{STATUS_LABEL[status]}</span>
            <span className={styles.stepTime}>
              {done ? (time ? formatTime(time) : 'Registrado') : next ? (incident.assignee ? 'Siguiente' : 'Esperando a un rescatista') : 'Pendiente'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className={styles.legendItem}>
      <span className={styles.legendDot} style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
}
