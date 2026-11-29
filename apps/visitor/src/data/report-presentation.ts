import { isOpen, type IncidentStatus, type OutboxRecord } from '@/services/sos-outbox';

/**
 * Copy for V08 (and V09/V10) built from what the phone actually knows. Every line
 * refers to a verifiable fact: saved on this phone, answered by the server with a
 * folio, or accepted by a rescuer according to the server.
 */

export type CycleRowState = 'done' | 'pending';

type Row = { state: CycleRowState; detail: string };

export type ReportView = {
  title: string;
  badgeLabel: string;
  badgeTone: 'warning' | 'success' | 'danger' | 'info';
  cycle: { device: Row; server: Row; rescuer: Row };
  notice: { tone: 'warning' | 'success' | 'danger' | 'info'; text: string };
};

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'nunca';
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `el ${formatDate(iso)}`;
}

function stepTime(record: OutboxRecord, status: IncidentStatus): string | null {
  return record.report?.timeline.find((step) => step.status === status)?.at ?? null;
}

const TITLE: Record<IncidentStatus, string> = {
  nueva: 'Recibida por el servidor',
  recibido: 'Aceptada por un rescatista',
  despachado: 'Rescatista en camino',
  en_sitio: 'Rescatista en sitio',
  evacuado: 'Evacuación registrada',
  cerrado: 'Atención cerrada',
};

export function presentReport(record: OutboxRecord): ReportView {
  const device: Row = { state: 'done', detail: `Guardada a las ${formatTime(record.createdAt)} con el identificador ${shortId(record)}` };

  if (record.delivery !== 'recibida' || !record.report) {
    const rescuer: Row = { state: 'pending', detail: 'Ningún rescatista la ha aceptado' };

    if (record.delivery === 'rechazada') {
      return {
        title: 'El servidor no aceptó la solicitud',
        badgeLabel: 'Rechazada por el servidor',
        badgeTone: 'danger',
        cycle: { device, server: { state: 'pending', detail: record.lastFailure?.message ?? 'Datos no válidos' }, rescuer },
        notice: {
          tone: 'danger',
          text: 'El servidor rechazó los datos de esta solicitud. Crea una nueva solicitud o pide ayuda por otro medio.',
        },
      };
    }
    if (record.attempts === 0) {
      return {
        title: 'Enviando solicitud',
        badgeLabel: 'Guardada en este dispositivo',
        badgeTone: 'info',
        cycle: { device, server: { state: 'pending', detail: 'Enviando al servidor del parque…' }, rescuer },
        notice: { tone: 'warning', text: 'Aún no hay confirmación del servidor. No asumas que alguien recibió tu solicitud.' },
      };
    }
    if (record.delivery === 'sin_confirmar') {
      return {
        title: 'Enviada, sin confirmación',
        badgeLabel: 'Pendiente de confirmación',
        badgeTone: 'warning',
        cycle: {
          device,
          server: { state: 'pending', detail: `Sin respuesta; último intento a las ${formatTime(record.lastAttemptAt)}` },
          rescuer,
        },
        notice: {
          tone: 'warning',
          text: 'El servidor no respondió a tiempo: puede o no haberla recibido. Se reintentará con el mismo identificador, sin duplicarla.',
        },
      };
    }
    const serverError = record.lastFailure?.kind === 'server';
    return {
      title: 'Guardada, sin enviar',
      badgeLabel: serverError ? 'Error del servidor' : 'Sin conexión con el servidor',
      badgeTone: 'warning',
      cycle: {
        device,
        server: { state: 'pending', detail: `No recibida; último intento a las ${formatTime(record.lastAttemptAt)}` },
        rescuer,
      },
      notice: {
        tone: 'warning',
        text: serverError
          ? 'El servidor respondió con un error y no guardó tu solicitud. Sigue guardada en este teléfono y se reintentará.'
          : 'El servidor no ha recibido tu solicitud. Sigue guardada en este teléfono y se reintentará al recuperar la conexión mientras la app esté abierta.',
      },
    };
  }

  const report = record.report;
  const server: Row = {
    state: 'done',
    detail: `Folio ${report.folio}, registrado a las ${formatTime(report.receivedAt)}`,
  };
  const accepted = report.acceptedAt !== null;
  const rescuer: Row = accepted
    ? { state: 'done', detail: `${report.assigneeLabel ?? 'Un rescatista'}, a las ${formatTime(report.acceptedAt)}` }
    : { state: 'pending', detail: 'Ningún rescatista la ha aceptado todavía' };

  const notices: Record<IncidentStatus, string> = {
    nueva: 'El servidor del parque recibió tu solicitud. Todavía no la acepta un rescatista; no hay despacho confirmado.',
    recibido: `${report.assigneeLabel ?? 'Un rescatista'} aceptó tu solicitud. Si es seguro, permanece en un lugar identificable.`,
    despachado: `El equipo registró su salida a las ${formatTime(stepTime(record, 'despachado'))}. No hay tiempo estimado de llegada.`,
    en_sitio: `El equipo registró su llegada a las ${formatTime(stepTime(record, 'en_sitio'))}.`,
    evacuado: `El equipo registró la evacuación a las ${formatTime(stepTime(record, 'evacuado'))}.`,
    cerrado: `El equipo cerró la atención a las ${formatTime(report.closedAt)}.`,
  };

  return {
    title: TITLE[report.status],
    badgeLabel: report.isTest ? 'Prueba local, confirmada por el servidor' : 'Confirmada por el servidor',
    badgeTone: 'success',
    cycle: { device, server, rescuer },
    notice: { tone: report.status === 'nueva' ? 'warning' : 'success', text: notices[report.status] },
  };
}

/** First block of the UUID, enough to recognize the request on screen. */
export function shortId(record: OutboxRecord): string {
  return record.clientRequestId.slice(0, 8).toUpperCase();
}

/** Main label for a request: the folio once the server assigned one. */
export function requestLabel(record: OutboxRecord): string {
  return record.report?.folio ?? `Solicitud ${shortId(record)}`;
}

export const STATUS_SHORT: Record<IncidentStatus, string> = {
  nueva: 'Recibida, sin aceptar',
  recibido: 'Aceptada',
  despachado: 'En camino',
  en_sitio: 'En sitio',
  evacuado: 'Evacuado',
  cerrado: 'Cerrada',
};

/** Home keeps showing a request while it is open, and for 12 hours after it closes. */
export function showOnHome(record: OutboxRecord, now = Date.now()): boolean {
  return isOpen(record) || now - new Date(record.createdAt).getTime() < 12 * 3600_000;
}
