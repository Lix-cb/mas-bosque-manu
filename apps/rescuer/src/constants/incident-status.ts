import type { IncidentCategory, IncidentPriority, IncidentStatus, Resolution } from '@/types/models';

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  nueva: 'Nueva',
  recibido: 'Recibido',
  despachado: 'Despachado',
  en_sitio: 'En sitio',
  evacuado: 'Evacuado',
  cerrado: 'Cerrado',
};

/** Short explanation of each step, as it is recorded in the history. */
export const STATUS_DETAIL: Record<IncidentStatus, string> = {
  nueva: 'Solicitud recibida por el servidor',
  recibido: 'Incidente aceptado',
  despachado: 'Equipo en camino',
  en_sitio: 'Personal en el lugar',
  evacuado: 'Persona evacuada',
  cerrado: 'Atención cerrada',
};

/** Lifecycle order used to draw the response cycle (R05). The server enforces it. */
export const STATUS_ORDER: IncidentStatus[] = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'];

export const CATEGORY_LABEL: Record<IncidentCategory, string> = {
  lesion: 'Lesión',
  caida: 'Caída',
  rescate: 'Rescate',
  consulta: 'Consulta',
  otro: 'Sin clasificar',
};

export const PRIORITY_LABEL: Record<IncidentPriority, string> = {
  alta: 'alta',
  media: 'media',
  baja: 'baja',
};

export const RESOLUTION_LABEL: Record<Resolution, string> = {
  atendido_en_sitio: 'Atendido en sitio, sin traslado',
  evacuado: 'Evacuación completada',
  falsa_alarma: 'Falsa alarma',
  duplicado: 'Reporte duplicado',
  sin_contacto: 'Sin contacto',
};
