import { Inbox, Plus, Search } from '../components/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button, Card, ChipGroup, EmptyState, Field, Modal, Notice, PageHead, Tag } from '../components/ui';
import { fieldStyles, tableStyles } from '../components/ui-styles';
import {
  CATEGORY_LABEL,
  PRIORITY_LABEL,
  STATUS_LABEL,
  formatDateTime,
  formatTime,
  statusTone,
} from '../constants/incident-status';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import type { Incident, IncidentCategory, IncidentPriority, Point, Trail } from '../types/models';
import styles from './pages.module.css';

type Filter = 'todos' | 'activos' | 'cerrados';

const FILTER_QUERY: Record<Filter, string> = { todos: 'todos', activos: 'abiertos', cerrados: 'cerrados' };

/**
 * A03 · Incident management. Filters and search run on the server, and the table
 * refreshes every few seconds. "Nuevo reporte" records a request received by phone
 * or radio, which then reaches the rescuer inbox.
 */
export function IncidentsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('todos');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const params = new URLSearchParams({ status: FILTER_QUERY[filter], order: 'recientes', limit: '300' });
  if (query.trim()) params.set('q', query.trim());
  const { data, error, loading, loadedAt, reload } = useApi<{ items: Incident[] }>(`/incidents?${params}`, 8_000);
  const rows = data?.items ?? [];
  const pendingQuery = useApi<{ items: Incident[] }>('/incidents?status=abiertos&order=prioridad&limit=50', 8_000);
  const highlight = pendingQuery.data?.items.find((incident) => incident.status === 'nueva' && !incident.assignee) ?? null;

  return (
    <div className={styles.stack}>
      <PageHead
        title="Gestión de incidentes"
        subtitle="Seguimiento de solicitudes recibidas"
        actions={loadedAt ? <Tag tone="info">{`Actualizado ${formatTime(loadedAt)}`}</Tag> : undefined}
      />

      {highlight ? (
        <div className={styles.alertField} role="status">
          <h2 className={styles.alertTitle}>{`${highlight.folio} sin asignar desde las ${formatTime(highlight.receivedAt)}`}</h2>
          <p className={styles.alertBody}>{`${highlight.title}, ${highlight.zoneLabel}. Ningún rescatista lo ha tomado.`}</p>
          <div className={styles.alertActions}>
            <button type="button" className={`${styles.alertButton} ${styles.alertButtonMain}`} onClick={() => navigate(`/incidentes/${highlight.folio}#asignar`)}>
              Asignar equipo
            </button>
            <button type="button" className={styles.alertButton} onClick={() => navigate(`/incidentes/${highlight.folio}`)}>
              Ver detalle
            </button>
            <button type="button" className={styles.alertButton} onClick={() => navigate(`/incidentes/${highlight.folio}#estado`)}>
              Actualizar estado
            </button>
          </div>
        </div>
      ) : null}

      <div className={styles.toolbar}>
        <ChipGroup
          label="Filtrar incidentes"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'activos', label: 'Activos' },
            { value: 'cerrados', label: 'Cerrados' },
          ]}
          extra={
            <Button icon={<Plus size={18} aria-hidden />} onClick={() => setCreating(true)}>
              Nuevo reporte
            </Button>
          }
        />
        <div className={styles.toolbarSpacer} />
        <div className={styles.searchBox}>
          <Search size={17} color="var(--text-muted)" aria-hidden />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por folio, categoría o zona"
            aria-label="Buscar incidentes en la tabla"
          />
        </div>
      </div>

      {error ? <Notice tone="warning">{`No se pudo actualizar la tabla: ${error.message}`}</Notice> : null}

      <Card flush>
        {rows.length === 0 ? (
          <EmptyState
            icon={<Inbox size={36} />}
            title={loading ? 'Cargando incidentes…' : 'Sin coincidencias'}
            body={
              loading
                ? 'Consultando la base de datos.'
                : 'Ningún incidente coincide con el filtro o la búsqueda. No es un fallo de conexión.'
            }
            action={
              query ? (
                <Button kind="secondary" onClick={() => setQuery('')}>
                  Limpiar búsqueda
                </Button>
              ) : (
                <Button kind="secondary" onClick={() => setFilter('todos')}>
                  Ver todos
                </Button>
              )
            }
          />
        ) : (
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <caption className="sr-only">Incidentes, {rows.length} registros</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Categoría</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Zona</th>
                  <th scope="col">Recibido</th>
                  <th scope="col">Asignado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((incident) => (
                  <tr key={incident.folio}>
                    <td>
                      <button
                        type="button"
                        className={tableStyles.rowButton}
                        onClick={() => navigate(`/incidentes/${incident.folio}`)}
                      >
                        {incident.folio}
                      </button>
                    </td>
                    <td>{CATEGORY_LABEL[incident.category]}</td>
                    <td>
                      <Tag tone={statusTone[incident.status]}>{STATUS_LABEL[incident.status]}</Tag>
                    </td>
                    <td>{incident.zoneLabel}</td>
                    <td>{formatDateTime(incident.receivedAt)}</td>
                    <td>{incident.assignee ? incident.assignee.displayName : 'Sin asignar'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>


      <Notice tone="admin">
        Cada cambio se valida en el servidor y queda registrado con el usuario y la hora en el
        historial del incidente.
      </Notice>

      {creating ? (
        <NewIncidentModal
          onClose={() => setCreating(false)}
          onCreated={(folio) => {
            setCreating(false);
            void reload();
            navigate(`/incidentes/${folio}`);
          }}
        />
      ) : null}
    </div>
  );
}

function NewIncidentModal({ onClose, onCreated }: { onClose: () => void; onCreated: (folio: string) => void }) {
  const { request, notify } = useSession();
  const catalog = useApi<{ trails: Trail[]; points: Point[] }>('/admin/catalog');
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState('');
  const [reference, setReference] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('lesion');
  const [priority, setPriority] = useState<IncidentPriority>('alta');
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleError = touched && title.trim().length < 3;
  const trails = (catalog.data?.trails ?? []).filter((trail) => trail.status !== 'retirado');
  const points = (catalog.data?.points ?? []).filter((point) => point.status !== 'retirado');

  const submit = async () => {
    setTouched(true);
    if (title.trim().length < 3) return;
    setSaving(true);
    setError(null);
    const [type, id] = reference.split(':');
    try {
      const result = await request<{ incident: Incident }>('/incidents', {
        body: {
          title: title.trim(),
          category,
          priority,
          zoneLabel: zone.trim() || null,
          description: description.trim() || null,
          trailId: type === 'trail' ? id : null,
          pointId: type === 'point' ? id : null,
        },
      });
      notify(`${result.incident.folio} registrado. Ya aparece en la bandeja de los rescatistas.`);
      onCreated(result.incident.folio);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo registrar el reporte.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Nuevo reporte"
      description="Para solicitudes recibidas por teléfono o radio. Se guarda en el servidor y llega a la bandeja de los rescatistas."
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? 'Guardando…' : 'Crear registro'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Título" htmlFor="new-incident-title">
          <input
            id="new-incident-title"
            className={fieldStyles.input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={titleError}
            placeholder="Ej. Caída reportada en el sendero"
          />
          {titleError ? <p className={styles.fieldError}>Escribe al menos tres caracteres.</p> : null}
        </Field>

        <Field label="Referencia del catálogo (opcional)" htmlFor="new-incident-reference">
          <select
            id="new-incident-reference"
            className={fieldStyles.select}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          >
            <option value="">Sin referencia</option>
            <optgroup label="Rutas">
              {trails.map((trail) => (
                <option key={trail.id} value={`trail:${trail.id}`}>
                  {trail.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Lugares y señales">
              {points.map((point) => (
                <option key={point.id} value={`point:${point.id}`}>
                  {point.name}
                </option>
              ))}
            </optgroup>
          </select>
        </Field>

        <Field label="Zona (texto libre)" htmlFor="new-incident-zone">
          <input
            id="new-incident-zone"
            className={fieldStyles.input}
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            placeholder="Ej. Cerca del Acceso Norte"
          />
        </Field>

        <Field label="Categoría" htmlFor="new-incident-category">
          <select
            id="new-incident-category"
            className={fieldStyles.select}
            value={category}
            onChange={(event) => setCategory(event.target.value as IncidentCategory)}
          >
            {(Object.keys(CATEGORY_LABEL) as IncidentCategory[]).map((option) => (
              <option key={option} value={option}>
                {CATEGORY_LABEL[option]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Prioridad" htmlFor="new-incident-priority">
          <select
            id="new-incident-priority"
            className={fieldStyles.select}
            value={priority}
            onChange={(event) => setPriority(event.target.value as IncidentPriority)}
          >
            {(Object.keys(PRIORITY_LABEL) as IncidentPriority[]).map((option) => (
              <option key={option} value={option}>
                {PRIORITY_LABEL[option]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Descripción (opcional)" htmlFor="new-incident-description">
          <textarea
            id="new-incident-description"
            className={fieldStyles.textarea}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={1000}
          />
        </Field>

        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}
