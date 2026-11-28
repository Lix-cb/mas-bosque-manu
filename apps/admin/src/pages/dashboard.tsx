import { CheckCircle2, Clock, Inbox, ShieldCheck, TriangleAlert, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { IncidentChart } from '../components/incident-chart';
import { Button, Card, EmptyState, Notice, PageHead, Tag } from '../components/ui';
import { CATEGORY_LABEL, STATUS_LABEL, formatTime, priorityTone } from '../constants/incident-status';
import { useApi } from '../hooks/use-api';
import type { Dashboard, Incident } from '../types/models';
import styles from './pages.module.css';

/**
 * A02 · Dashboard. Every number comes from the database and the page refreshes
 * every few seconds, so a new SOS appears without reloading the page.
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const { data, error, loadedAt, reload } = useApi<Dashboard>('/admin/dashboard', 8_000);

  if (!data) {
    return (
      <>
        <PageHead title="Panel general" subtitle="Vista general del sistema" />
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

  const { kpis } = data;

  return (
    <div className={styles.stack}>
      <PageHead
        title="Panel general"
        subtitle="Vista general del sistema"
        actions={<Tag tone="info">{`Actualizado ${formatTime(loadedAt)}`}</Tag>}
      />

      {error ? <Notice tone="warning">{`Sin conexión con la API: se muestran los datos de las ${formatTime(loadedAt)}.`}</Notice> : null}

      <div className={styles.kpiGrid}>
        <Kpi icon={<TriangleAlert size={18} color="var(--danger)" />} label="Incidentes abiertos" value={pad(kpis.openIncidents)} valueColor="var(--danger)" />
        <Kpi
          icon={<Users size={18} color="var(--success)" />}
          label="Rescatistas activos"
          value={pad(kpis.activeRescuers)}
          detail={`${kpis.availableRescuers} en turno`}
          valueColor="var(--success)"
        />
        <Kpi icon={<Clock size={18} color="var(--warning)" />} label="Sin asignar" value={pad(kpis.unassigned)} valueColor="var(--warning)" />
        <Kpi
          icon={<ShieldCheck size={18} color="var(--admin)" />}
          label="Servicios"
          value={data.services.database === 'ok' ? 'OK' : 'Falla'}
          detail={data.services.database === 'ok' ? `BD ${data.services.databaseLatencyMs} ms` : 'Base de datos sin respuesta'}
          valueColor={data.services.database === 'ok' ? 'var(--admin)' : 'var(--danger)'}
        />
      </div>

      <Card>
        <IncidentChart data={data.monthly} showDemoTag={false} />
      </Card>

      <Card>
        <h2 className={styles.sectionTitle}>Actividad reciente</h2>
        {data.recent.length === 0 ? (
          <p className={styles.muted}>Todavía no hay incidentes registrados.</p>
        ) : (
          data.recent.map((incident) => (
            <ActivityRow key={incident.folio} incident={incident} onOpen={() => navigate(`/incidentes/${incident.folio}`)} />
          ))
        )}
        <p className={styles.mutedSmall}>{kpis.last24h} incidentes recibidos en las últimas 24 horas.</p>
      </Card>

      <Notice tone="admin">
        Las cifras provienen de la base de datos del proyecto. Los incidentes son pruebas
        locales: no hay conexión con el 911 ni con otros servicios de emergencia.
      </Notice>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  detail,
  valueColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail?: string;
  valueColor?: string;
}) {
  return (
    <div className={styles.kpiCard}>
      <div className={styles.kpiHead}>
        {icon}
        {label}
      </div>
      <div className={styles.kpiValue} style={{ color: valueColor }}>
        {value}
      </div>
      {detail ? <div className={styles.mutedSmall}>{detail}</div> : null}
    </div>
  );
}

function ActivityRow({ incident, onOpen }: { incident: Incident; onOpen: () => void }) {
  const closed = incident.status === 'cerrado';
  return (
    <button type="button" className={styles.activityRow} onClick={onOpen}>
      <span
        className={styles.activityIcon}
        style={{ background: closed ? 'var(--success-surface)' : 'var(--danger-surface)' }}
        aria-hidden
      >
        {closed ? <CheckCircle2 size={20} color="var(--success)" /> : <TriangleAlert size={20} color="var(--danger)" />}
      </span>
      <span className={styles.activityText}>
        <span className={styles.activityTitle}>
          {incident.folio} · {CATEGORY_LABEL[incident.category]} · {incident.zoneLabel}
        </span>
        <span className={styles.activityMeta}>
          {STATUS_LABEL[incident.status]} · recibido {formatTime(incident.receivedAt)}
          {incident.assignee ? ` · ${incident.assignee.displayName}` : ' · sin asignar'}
        </span>
      </span>
      {closed ? <Tag tone="success">Cerrado</Tag> : <Tag tone={priorityTone[incident.priority]}>{incident.priority}</Tag>}
    </button>
  );
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}
