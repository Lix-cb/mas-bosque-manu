/**
 * Records as the API returns them (apps/api). Every incident comes from the server;
 * nothing is invented on the phone.
 */

/**
 * Response cycle from the design (R05/R06):
 * Nueva → Recibido (accepted) → Despachado (on the way) → En sitio → Evacuado → Cerrado.
 */
export type IncidentStatus = 'nueva' | 'recibido' | 'despachado' | 'en_sitio' | 'evacuado' | 'cerrado';

export type IncidentPriority = 'alta' | 'media' | 'baja';

export type IncidentCategory = 'lesion' | 'caida' | 'rescate' | 'consulta' | 'otro';

export type Resolution = 'atendido_en_sitio' | 'evacuado' | 'falsa_alarma' | 'duplicado' | 'sin_contacto';

export type IncidentEvent = {
  id: number;
  type: 'creado' | 'aceptado' | 'asignado' | 'estado' | 'cierre' | 'nota';
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  actor: { type: 'visitante' | 'rescatista' | 'administrador' | 'sistema'; displayName: string | null };
  note: string | null;
  createdAt: string;
};

export type Incident = {
  folio: string;
  title: string;
  summary: string;
  category: IncidentCategory;
  priority: IncidentPriority;
  status: IncidentStatus;
  source: 'visitante' | 'panel' | 'semilla';
  isTest: boolean;
  zoneLabel: string;
  description: string | null;
  reference: {
    type: 'trail' | 'point';
    id: string;
    name: string;
    isManual: boolean;
    mapX: number | null;
    mapY: number | null;
    /** Validated coordinates of the reference, when the admin has set them. */
    latitude: number | null;
    longitude: number | null;
  } | null;
  location: {
    latitude: number;
    longitude: number;
    accuracyM: number | null;
    capturedAt: string | null;
    source: 'gps' | 'ultima_conocida';
  } | null;
  reportedAt: string;
  receivedAt: string;
  acceptedAt: string | null;
  closedAt: string | null;
  resolution: Resolution | null;
  assignee: { id: number; displayName: string; teamId: string | null; teamName: string | null } | null;
  version: number;
  updatedAt: string;
};

export type IncidentDetail = Incident & {
  events: IncidentEvent[];
  allowedTransitions: IncidentStatus[];
  closeResolutions: Resolution[];
  canAccept: boolean;
};

export type StaffAvailability = 'en_turno' | 'ocupado' | 'fuera_de_turno';

export type StaffProfile = {
  id: number;
  email: string;
  displayName: string;
  role: 'administrador' | 'rescatista';
  teamId: string | null;
  teamName: string | null;
  availability: StaffAvailability;
};

export type Team = {
  id: string;
  name: string;
  note: string;
  availability: 'en_linea' | 'ocupado' | 'inactivo' | 'gestion';
  members: number;
  openIncidents: number;
};

/** A change made on the phone that the server has not confirmed yet (R08). */
export type PendingAction = {
  /** Same id on every retry, so the server never records the action twice. */
  actionId: string;
  folio: string;
  kind: 'accept' | 'transition';
  toStatus: IncidentStatus | null;
  expectedStatus: IncidentStatus | null;
  note: string | null;
  resolution: Resolution | null;
  createdAt: string;
  attempts: number;
  lastError: string | null;
};
