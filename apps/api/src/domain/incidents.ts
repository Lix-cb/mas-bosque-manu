/**
 * Incident lifecycle, following the Stage 2 response cycle:
 *   nueva → recibido → despachado → en_sitio → (evacuado) → cerrado
 *
 * - nueva:      stored by the server, nobody has accepted it yet.
 * - recibido:   a rescuer accepted it (or an admin assigned it); it has an owner.
 * - despachado: the rescuer is on the way ("en camino").
 * - en_sitio:   the rescuer reached the person.
 * - evacuado:   the person was moved out (optional step).
 * - cerrado:    closed with a resolution.
 */

export const INCIDENT_STATUSES = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const OPEN_STATUSES: IncidentStatus[] = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado'];

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  nueva: 'Nueva',
  recibido: 'Recibido',
  despachado: 'Despachado',
  en_sitio: 'En sitio',
  evacuado: 'Evacuado',
  cerrado: 'Cerrado',
};

export const CATEGORIES = ['lesion', 'caida', 'rescate', 'consulta', 'otro'] as const;
export type IncidentCategory = (typeof CATEGORIES)[number];

export const PRIORITIES = ['alta', 'media', 'baja'] as const;
export type IncidentPriority = (typeof PRIORITIES)[number];

export const RESOLUTIONS = ['atendido_en_sitio', 'evacuado', 'falsa_alarma', 'duplicado', 'sin_contacto'] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

export const RESOLUTION_LABEL: Record<Resolution, string> = {
  atendido_en_sitio: 'Atendido en sitio',
  evacuado: 'Evacuación completada',
  falsa_alarma: 'Falsa alarma',
  duplicado: 'Reporte duplicado',
  sin_contacto: 'Sin contacto',
};

/** Regular forward steps. Accepting (nueva → recibido) is a separate action. */
const NEXT_STEP: Record<IncidentStatus, IncidentStatus[]> = {
  nueva: [],
  recibido: ['despachado'],
  despachado: ['en_sitio'],
  en_sitio: ['evacuado', 'cerrado'],
  evacuado: ['cerrado'],
  cerrado: [],
};

/** Resolutions that only an administrator can use, from any open status. */
const ADMIN_ONLY_RESOLUTIONS: Resolution[] = ['falsa_alarma', 'duplicado', 'sin_contacto'];

export type StaffRole = 'administrador' | 'rescatista';

export type Actor = {
  id: number;
  role: StaffRole;
  teamId: string | null;
  displayName: string;
};

export type RescuerVisibility = 'propios' | 'equipo' | 'todos';

export type IncidentAccessFacts = {
  status: IncidentStatus;
  assignedStaffId: number | null;
  assignedTeamId: string | null;
};

/** Whether the actor may read the incident (and its location). */
export function canView(incident: IncidentAccessFacts, actor: Actor, visibility: RescuerVisibility): boolean {
  if (actor.role === 'administrador') return true;
  // Unassigned incidents are visible to every rescuer, so anyone can accept them.
  if (incident.status === 'nueva' && incident.assignedStaffId === null) return true;
  if (incident.assignedStaffId === actor.id) return true;
  if (visibility === 'todos') return true;
  return visibility === 'equipo' && actor.teamId !== null && incident.assignedTeamId === actor.teamId;
}

export function canAccept(incident: IncidentAccessFacts, actor: Actor): boolean {
  return actor.role === 'rescatista' && incident.status === 'nueva' && incident.assignedStaffId === null;
}

/** Statuses the actor can move the incident to with a regular transition. */
export function allowedTransitions(incident: IncidentAccessFacts, actor: Actor): IncidentStatus[] {
  if (incident.status === 'cerrado') return [];
  if (actor.role === 'rescatista') {
    return incident.assignedStaffId === actor.id ? NEXT_STEP[incident.status] : [];
  }
  // Administrators follow the same steps and can also close any open incident
  // (false alarm, duplicate, no contact).
  const steps = incident.status === 'nueva' ? [] : NEXT_STEP[incident.status];
  return steps.includes('cerrado') ? steps : [...steps, 'cerrado'];
}

/** Resolutions accepted when closing from the given status. */
export function allowedResolutions(from: IncidentStatus, actor: Actor): Resolution[] {
  const regular: Resolution[] = from === 'en_sitio' ? ['atendido_en_sitio'] : from === 'evacuado' ? ['evacuado'] : [];
  return actor.role === 'administrador' ? [...regular, ...ADMIN_ONLY_RESOLUTIONS] : regular;
}

export function defaultResolution(from: IncidentStatus): Resolution | null {
  if (from === 'en_sitio') return 'atendido_en_sitio';
  if (from === 'evacuado') return 'evacuado';
  return null;
}

export const folioFor = (id: number): string => `MBM-${String(id).padStart(4, '0')}`;
