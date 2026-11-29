import { ArrowLeft } from '../components/icons';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { LeafletMap, type MapPin } from '../components/leaflet-map';
import { Button, Card, EmptyState, Field, Modal, Notice, PageHead, Tag } from '../components/ui';
import { fieldStyles } from '../components/ui-styles';
import {
  CATEGORY_LABEL,
  PRIORITY_LABEL,
  RESOLUTION_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  formatDateTime,
  formatTime,
  statusTone,
} from '../constants/incident-status';
import { INCIDENT_COLOR } from '../constants/map-colors';
import { asSentences } from '../constants/text';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import { newActionId } from '../services/api';
import type { IncidentDetail, IncidentEvent, IncidentStatus, Resolution, StaffMember } from '../types/models';
import styles from './pages.module.css';

/**
 * A03 · Incident detail (a side panel in the mockup, its own page here). Shows the
 * history recorded by the server, assigns the incident to a rescuer and moves it
 * through the lifecycle. The server validates every change.
 */
export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <IncidentDetailView key={id} folio={id ?? ''} />;
}

function IncidentDetailView({ folio }: { folio: string }) {
  const navigate = useNavigate();
  const { request, notify } = useSession();
  const { data, error, reload } = useApi<{ incident: IncidentDetail }>(`/incidents/${encodeURIComponent(folio)}`, 6_000);
  const staff = useApi<{ items: StaffMember[] }>('/admin/staff');
  const geo = useApi<unknown>('/public/geo');
  const [pendingStatus, setPendingStatus] = useState<IncidentStatus | null>(null);
  const [resolution, setResolution] = useState<Resolution | ''>('');
  const [note, setNote] = useState('');
  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const incident = data?.incident;

  if (!incident) {
    return (
      <Card>
        <EmptyState
          icon={<ArrowLeft size={34} />}
          title={error ? 'Incidente no disponible' : 'Cargando incidente…'}
          body={error ? error.message : 'Consultando la base de datos.'}
          action={<Button onClick={() => navigate('/incidentes')}>Volver a la tabla</Button>}
        />
      </Card>
    );
  }

  const rescuers = (staff.data?.items ?? []).filter((member) => member.role === 'rescatista' && member.isActive);
  const selectedAssignee = assignee || (incident.assignee ? String(incident.assignee.id) : '');
  const closing = pendingStatus === 'cerrado';
  const chosenResolution = resolution || incident.closeResolutions[0] || '';

  const run = async (work: () => Promise<{ incident: IncidentDetail; replayed: boolean }>, success: string) => {
    setBusy(true);
    setActionError(null);
    try {
      await work();
      notify(success);
      await reload();
      return true;
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'No se pudo guardar el cambio.');
      await reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const confirmStatus = async () => {
    if (!pendingStatus) return;
    const target = pendingStatus;
    const ok = await run(
      () =>
        request(`/incidents/${incident.folio}/transition`, {
          body: {
            toStatus: target,
            expectedStatus: incident.status,
            note: note.trim() || null,
            resolution: target === 'cerrado' ? chosenResolution || null : null,
            actionId: newActionId(),
          },
        }),
      `${incident.folio} pasó a «${STATUS_LABEL[target]}».`,
    );
    if (ok) {
      setPendingStatus(null);
      setNote('');
      setResolution('');
    }
  };

  const saveAssignment = async () => {
    if (!selectedAssignee) return;
    const member = rescuers.find((item) => String(item.id) === selectedAssignee);
    await run(
      () =>
        request(`/incidents/${incident.folio}/assign`, {
          body: { staffId: Number(selectedAssignee), actionId: newActionId() },
        }),
      `${incident.folio} asignado a ${member?.displayName ?? 'el rescatista'}.`,
    );
  };

  const location = incident.location;
  const reference = incident.reference;
  const pins: MapPin[] = [
    ...(location
      ? [{ id: 'gps', lat: location.latitude, lng: location.longitude, label: 'GPS del visitante', color: INCIDENT_COLOR, size: 10 }]
      : []),
    ...(reference && reference.latitude !== null && reference.longitude !== null
      ? [{ id: 'ref', lat: reference.latitude, lng: reference.longitude, label: `Referencia: ${reference.name}`, color: '#A92911' }]
      : []),
  ];
  const mapFocus = pins[0] ? { lat: pins[0].lat, lng: pins[0].lng, zoom: 15 } : null;

  return (
    <div className={styles.stack}>
      <PageHead
        title={`${incident.folio}: ${incident.title}`}
        subtitle={`Recibido el ${formatDateTime(incident.receivedAt)}. ${SOURCE_LABEL[incident.source]}.`}
        actions={
          <div className={styles.pageActions}>
            <Tag tone={statusTone[incident.status]}>{STATUS_LABEL[incident.status]}</Tag>
            {incident.isTest ? <Tag tone="warning">Prueba local</Tag> : null}
            <Button kind="secondary" icon={<ArrowLeft size={17} aria-hidden />} onClick={() => navigate('/incidentes')}>
              Volver
            </Button>
          </div>
        }
      />

      {error ? <Notice tone="warning">{`Sin conexión con la API: se muestra la última información (${error.message}).`}</Notice> : null}
      {actionError ? <Notice tone="danger">{actionError}</Notice> : null}

      <div className={styles.splitGrid}>
        <Card>
          <h2 className={styles.sectionTitle}>Información del registro</h2>
          <div className={styles.detailList}>
            <Detail label="Categoría" value={CATEGORY_LABEL[incident.category]} />
            <Detail label="Prioridad" value={PRIORITY_LABEL[incident.priority]} />
            <Detail
              label="Zona reportada"
              value={incident.reference?.isManual ? `${incident.zoneLabel} (elegida a mano)` : incident.zoneLabel}
            />
            <Detail
              label="Ubicación GPS"
              value={
                location
                  ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}${
                      location.accuracyM !== null ? `, ±${Math.round(location.accuracyM)} m` : ''
                    }. ${location.source === 'gps' ? 'GPS' : 'Última conocida'} a las ${formatTime(location.capturedAt)}`
                  : 'Sin coordenadas'
              }
            />
            <Detail label="Hora del reporte (teléfono)" value={formatDateTime(incident.reportedAt)} />
            <Detail label="Recepción en el servidor" value={formatDateTime(incident.receivedAt)} />
            <Detail
              label="Asignado a"
              value={
                incident.assignee
                  ? `${incident.assignee.displayName}${incident.assignee.teamName ? `, ${incident.assignee.teamName}` : ''}`
                  : 'Sin asignar'
              }
            />
            {incident.acceptedAt ? <Detail label="Aceptado" value={formatDateTime(incident.acceptedAt)} /> : null}
            {incident.closedAt ? (
              <Detail
                label="Cerrado"
                value={`${formatDateTime(incident.closedAt)}${incident.resolution ? `. ${RESOLUTION_LABEL[incident.resolution]}` : ''}`}
              />
            ) : null}
          </div>
          <p className={styles.mutedSmall}>{incident.description ?? 'Sin descripción adjunta.'}</p>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Acciones</h2>

          <div className={styles.formGrid}>
            <Field label="Cambiar estado" htmlFor="incident-status">
              <select
                id="incident-status"
                className={fieldStyles.select}
                value=""
                onChange={(event) => setPendingStatus((event.target.value || null) as IncidentStatus | null)}
                disabled={incident.allowedTransitions.length === 0 || busy}
              >
                <option value="">
                  {incident.allowedTransitions.length === 0
                    ? incident.status === 'cerrado'
                      ? 'Incidente cerrado'
                      : 'Asigna un rescatista primero'
                    : `Actual: ${STATUS_LABEL[incident.status]}`}
                </option>
                {incident.allowedTransitions.map((option) => (
                  <option key={option} value={option}>
                    {`Pasar a ${STATUS_LABEL[option]}`}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Asignar rescatista" htmlFor="incident-team">
              <select
                id="incident-team"
                className={fieldStyles.select}
                value={selectedAssignee}
                onChange={(event) => setAssignee(event.target.value)}
                disabled={incident.status === 'cerrado' || busy}
              >
                <option value="">Sin asignar</option>
                {rescuers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {`${member.displayName}${member.teamName ? `, ${member.teamName}` : ''} (${
                      member.availability === 'en_turno' ? 'en turno' : member.availability === 'ocupado' ? 'ocupado' : 'fuera de turno'
                    })`}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className={styles.formActions}>
            <Button
              onClick={() => void saveAssignment()}
              disabled={
                busy ||
                incident.status === 'cerrado' ||
                !selectedAssignee ||
                selectedAssignee === String(incident.assignee?.id ?? '')
              }
            >
              Guardar asignación
            </Button>
            <Button kind="secondary" onClick={() => navigate('/rescatistas')}>
              Ver rescatistas
            </Button>
          </div>
          <p className={styles.mutedSmall}>
            Si el incidente es nuevo, asignarlo equivale a aceptarlo en nombre del rescatista.
          </p>
        </Card>
      </div>

      <Card>
        <h2 className={styles.sectionTitle}>Ubicación</h2>
        <LeafletMap geo={geo.data} pins={pins} focus={mapFocus} height={320} label={`Mapa de ${incident.folio}`} />
        <p className={styles.mutedSmall}>
          {pins.length === 0
            ? 'Sin GPS del visitante ni referencia ubicada: confirma la zona por radio. '
            : 'Rojo: GPS enviado por el visitante. Naranja: referencia elegida, si tiene ubicación validada. '}
          Caminos y mapa base © OpenStreetMap contributors (ODbL), sin validar.
        </p>
      </Card>

      <Card>
        <h2 className={styles.sectionTitle}>Historial</h2>
        <ol className={styles.timeline}>
          {incident.events.map((event) => (
            <li key={event.id} className={styles.timelineItem}>
              <span className={styles.timelineTime}>{formatTime(event.createdAt)}</span>
              <div>
                <div className={styles.timelineTitle}>{eventTitle(event)}</div>
                <div className={styles.timelineDetail}>{eventDetail(event)}</div>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Modal
        open={pendingStatus !== null}
        title={closing ? '¿Cerrar el incidente?' : '¿Cambiar el estado del incidente?'}
        description={
          pendingStatus
            ? `${incident.folio} pasará de «${STATUS_LABEL[incident.status]}» a «${STATUS_LABEL[pendingStatus]}». El cambio queda en el historial con tu nombre.`
            : undefined
        }
        onClose={() => setPendingStatus(null)}
        actions={
          <>
            <Button kind="secondary" onClick={() => setPendingStatus(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void confirmStatus()} disabled={busy || (closing && !chosenResolution)}>
              {busy ? 'Guardando…' : 'Confirmar cambio'}
            </Button>
          </>
        }
      >
        <div className={styles.formGrid}>
          {closing ? (
            <Field label="Resultado" htmlFor="incident-resolution">
              <select
                id="incident-resolution"
                className={fieldStyles.select}
                value={chosenResolution}
                onChange={(event) => setResolution(event.target.value as Resolution)}
              >
                {incident.closeResolutions.map((option) => (
                  <option key={option} value={option}>
                    {RESOLUTION_LABEL[option]}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label="Nota (opcional)" htmlFor="incident-note">
            <textarea
              id="incident-note"
              className={fieldStyles.textarea}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

function eventTitle(event: IncidentEvent): string {
  if (event.type === 'creado') return 'Recibido por el servidor';
  if (event.type === 'aceptado') return 'Aceptado por el rescatista';
  if (event.type === 'asignado') return 'Asignado desde el panel';
  if (event.type === 'cierre') return 'Cerrado';
  return event.toStatus ? STATUS_LABEL[event.toStatus] : 'Nota';
}

function eventDetail(event: IncidentEvent): string {
  const actor =
    event.actor.displayName ??
    (event.actor.type === 'visitante' ? 'App del visitante' : event.actor.type === 'sistema' ? 'Sistema' : 'Personal');
  return event.note ? `${actor}: ${asSentences(event.note)}` : actor;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.detailRow}>
      <span className={styles.detailKey}>{label}</span>
      <span className={styles.detailValue}>{value}</span>
    </div>
  );
}
