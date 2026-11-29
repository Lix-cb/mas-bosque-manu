import { Clock, ShieldCheck, TriangleAlert, Wifi } from '../components/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button, Card, Field, ListRow, Notice, PageHead, Tag, type TagTone } from '../components/ui';
import { fieldStyles } from '../components/ui-styles';
import { formatDateTime } from '../constants/incident-status';
import { asSentences } from '../constants/text';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import { apiBaseUrl } from '../services/api';
import type { AppSettings, AuditItem, ServiceStatus } from '../types/models';
import styles from './pages.module.css';

const ICONS: Record<string, typeof ShieldCheck> = { auth: ShieldCheck, api: TriangleAlert, sos: Wifi };

const STATE_LABEL: Record<ServiceStatus['state'], string> = { activo: 'Activo', error: 'Falla', parcial: 'Parcial' };
const STATE_TONE: Record<ServiceStatus['state'], TagTone> = { activo: 'success', error: 'danger', parcial: 'warning' };

const VISIBILITY_HELP: Record<AppSettings['rescuerVisibility'], string> = {
  propios: 'Cada rescatista ve los incidentes sin asignar y los suyos.',
  equipo: 'Además de los suyos, ve los asignados a su equipo.',
  todos: 'Ve todos los incidentes, de cualquier equipo.',
};

/** Audit actions as the API records them, in words. Unknown ones fall back to the raw name. */
const AUDIT_LABEL: Record<string, string> = {
  'sesion.inicio': 'Inicio de sesión',
  'sesion.fallida': 'Inicio de sesión fallido',
  'personal.alta': 'Alta de personal',
  'personal.baja': 'Baja de personal',
  'personal.edicion': 'Edición de personal',
  'personal.contrasena': 'Contraseña restablecida',
  'personal.reactivacion': 'Personal reactivado',
  'equipo.alta': 'Alta de equipo',
  'equipo.edicion': 'Edición de equipo',
  'contenido.borrador': 'Contenido en borrador',
  'contenido.edicion': 'Edición de contenido',
  'contenido.publicado': 'Contenido publicado',
  'ruta.alta': 'Alta de ruta',
  'ruta.edicion': 'Edición de ruta',
  'ruta.borrador': 'Ruta en borrador',
  'ruta.publicado': 'Ruta publicada',
  'ruta.retirado': 'Ruta retirada',
  'ruta.eliminada': 'Ruta eliminada',
  'punto.alta': 'Alta de punto',
  'punto.edicion': 'Edición de punto',
  'punto.borrador': 'Punto en borrador',
  'punto.publicado': 'Punto publicado',
  'punto.retirado': 'Punto retirado',
  'punto.eliminado': 'Punto eliminado',
  'reporte.exportado': 'Reporte exportado',
  'configuracion.cambio': 'Cambio de configuración',
};

const ENTITY_LABEL: Record<string, string> = {
  staff: 'Personal',
  team: 'Equipo',
  content: 'Contenido',
  trail: 'Ruta',
  point: 'Punto',
  reporte: 'Reporte',
  settings: 'Configuración',
};

function auditLabel(action: string): string {
  return AUDIT_LABEL[action] ?? action;
}

function entityLabel(entityType: string | null): string {
  if (!entityType) return 'General';
  return ENTITY_LABEL[entityType] ?? entityType;
}

/** A08 · Settings and audit. Each setting is stored in the database and changes what the API does. */
export function SettingsPage() {
  const navigate = useNavigate();
  const { request, notify, signOut, profile } = useSession();
  const settings = useApi<{ settings: AppSettings; services: ServiceStatus[] }>('/admin/settings', 20_000);
  const audit = useApi<{ items: AuditItem[] }>('/admin/audit?limit=15', 20_000);

  return (
    <div className={styles.stack}>
      <PageHead title="Configuración" subtitle="Servicios, permisos y auditoría" />

      <Card>
        <h2 className={styles.sectionTitle}>Servicios y conectividad</h2>
        {(settings.data?.services ?? []).map((service) => {
          const Icon = ICONS[service.id] ?? ShieldCheck;
          return (
            <ListRow
              key={service.id}
              icon={<Icon size={19} />}
              title={service.name}
              detail={asSentences(service.detail)}
              right={<Tag tone={STATE_TONE[service.state]}>{STATE_LABEL[service.state]}</Tag>}
            />
          );
        })}
        {settings.error ? <Notice tone="danger">{settings.error.message}</Notice> : null}
        <p className={styles.mutedSmall}>API: {apiBaseUrl()}</p>
      </Card>

      {settings.data ? (
        <SettingsForm
          key={JSON.stringify(settings.data.settings)}
          initial={settings.data.settings}
          onSave={async (next) => {
            await request('/admin/settings', { method: 'PUT', body: next });
            notify('Configuración guardada. Se aplica desde la siguiente solicitud.');
            await Promise.all([settings.reload(), audit.reload()]);
          }}
        />
      ) : null}

      <Card>
        <h2 className={styles.sectionTitle}>Auditoría de actividad</h2>
        {(audit.data?.items ?? []).length === 0 ? (
          <p className={styles.muted}>Sin actividad registrada todavía.</p>
        ) : (
          (audit.data?.items ?? []).map((event) => (
            <ListRow
              key={event.id}
              icon={<Clock size={19} />}
              title={`${auditLabel(event.action)}: ${event.actorName ?? 'Sistema'}`}
              detail={`${formatDateTime(event.createdAt)}${event.detail ? `. ${asSentences(event.detail)}` : ''}`}
              right={<Tag tone="info">{entityLabel(event.entityType)}</Tag>}
            />
          ))
        )}
        <p className={styles.mutedSmall}>
          Inicios de sesión, cambios de personal, contenido, catálogo, configuración y exportaciones. Los cambios de
          estado de los incidentes quedan en el historial de cada incidente.
        </p>
      </Card>

      <Card>
        <h2 className={styles.sectionTitle}>Sesión</h2>
        <p className={styles.muted}>
          {profile ? `${profile.displayName} (${profile.email})` : ''}
        </p>
        <div className={styles.formActions}>
          <Button kind="secondary" onClick={() => navigate('/error')}>
            Ver la pantalla de error
          </Button>
          <Button
            kind="secondary"
            onClick={() => {
              void signOut().then(() => navigate('/'));
            }}
          >
            Cerrar sesión
          </Button>
        </div>
      </Card>
    </div>
  );
}

function SettingsForm({ initial, onSave }: { initial: AppSettings; onSave: (next: AppSettings) => Promise<void> }) {
  const [form, setForm] = useState<AppSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = JSON.stringify(form) !== JSON.stringify(initial);

  const save = async () => {
    if (!Number.isInteger(form.sessionHours) || form.sessionHours < 1 || form.sessionHours > 72) {
      setError('La duración de la sesión debe estar entre 1 y 72 horas.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <h2 className={styles.sectionTitle}>Permisos y operación</h2>
      <div className={styles.formGrid}>
        <Field label="Qué incidentes ve cada rescatista" htmlFor="setting-visibility">
          <select
            id="setting-visibility"
            className={fieldStyles.select}
            value={form.rescuerVisibility}
            onChange={(event) => setForm({ ...form, rescuerVisibility: event.target.value as AppSettings['rescuerVisibility'] })}
          >
            <option value="propios">Sin asignar y los suyos</option>
            <option value="equipo">También los de su equipo</option>
            <option value="todos">Todos</option>
          </select>
          <p className={styles.rangeValue}>{VISIBILITY_HELP[form.rescuerVisibility]}</p>
        </Field>
        <div className={styles.fieldRow}>
          <Field label="Prioridad de un SOS nuevo" htmlFor="setting-priority">
            <select
              id="setting-priority"
              className={fieldStyles.select}
              value={form.sosDefaultPriority}
              onChange={(event) => setForm({ ...form, sosDefaultPriority: event.target.value as AppSettings['sosDefaultPriority'] })}
            >
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </Field>
          <Field label="Duración de la sesión (horas)" htmlFor="setting-session">
            <input
              id="setting-session"
              className={fieldStyles.input}
              type="number"
              min={1}
              max={72}
              value={form.sessionHours}
              onChange={(event) => setForm({ ...form, sessionHours: Number(event.target.value) })}
            />
          </Field>
        </div>
      </div>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className={styles.formActions}>
        <Button onClick={() => void save()} disabled={!changed || saving}>
          {saving ? 'Guardando…' : 'Guardar configuración'}
        </Button>
        <Button kind="secondary" onClick={() => setForm(initial)} disabled={!changed || saving}>
          Descartar cambios
        </Button>
      </div>
      <p className={styles.mutedSmall}>
        La duración aplica a las sesiones que se abran después de guardar. La visibilidad y la prioridad aplican de inmediato.
      </p>
    </Card>
  );
}
