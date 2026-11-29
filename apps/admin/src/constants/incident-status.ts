import type { TagTone } from '../components/ui';
import type { IncidentCategory, IncidentPriority, IncidentStatus, Resolution } from '../types/models';

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  nueva: 'Nueva',
  recibido: 'Recibido',
  despachado: 'Despachado',
  en_sitio: 'En sitio',
  evacuado: 'Evacuado',
  cerrado: 'Cerrado',
};

/** Every status except "cerrado". */
export const OPEN_STATUSES: IncidentStatus[] = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado'];

/** Tag tone for each status (A03, A04 and the incident detail). */
export const statusTone: Record<IncidentStatus, TagTone> = {
  nueva: 'info',
  recibido: 'info',
  despachado: 'warning',
  en_sitio: 'warning',
  evacuado: 'success',
  cerrado: 'neutral',
};

export const CATEGORY_LABEL: Record<IncidentCategory, string> = {
  lesion: 'Lesión',
  caida: 'Caída',
  rescate: 'Rescate',
  consulta: 'Consulta',
  otro: 'Otro',
};

export const PRIORITY_LABEL: Record<IncidentPriority, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' };

export const priorityTone: Record<IncidentPriority, TagTone> = { alta: 'danger', media: 'warning', baja: 'info' };

export const RESOLUTION_LABEL: Record<Resolution, string> = {
  atendido_en_sitio: 'Atendido en sitio',
  evacuado: 'Evacuación completada',
  falsa_alarma: 'Falsa alarma',
  duplicado: 'Reporte duplicado',
  sin_contacto: 'Sin contacto',
};

export const SOURCE_LABEL: Record<'visitante' | 'panel' | 'semilla', string> = {
  visitante: 'App del visitante',
  panel: 'Capturado en el panel',
  semilla: 'Registro de prueba',
};

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return `${date.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${date.toLocaleTimeString(
    'es-MX',
    { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  )}`;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}
