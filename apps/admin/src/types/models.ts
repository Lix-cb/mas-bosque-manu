/** Records as the API returns them (apps/api). The panel keeps no data of its own. */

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

export type StaffRole = 'administrador' | 'rescatista';
export type StaffAvailability = 'en_turno' | 'ocupado' | 'fuera_de_turno';

export type StaffProfile = {
  id: number;
  email: string;
  displayName: string;
  role: StaffRole;
  teamId: string | null;
  teamName: string | null;
  availability: StaffAvailability;
};

export type StaffMember = StaffProfile & {
  isActive: boolean;
  lastLoginAt: string | null;
  openAssignments: number;
};

export type TeamAvailability = 'en_linea' | 'ocupado' | 'inactivo' | 'gestion';

export type Team = {
  id: string;
  name: string;
  note: string;
  availability: TeamAvailability;
  isActive: boolean;
  members: number;
  openIncidents: number;
};

export type Publication = 'borrador' | 'publicado' | 'retirado';

export type Trail = {
  id: string;
  name: string;
  summary: string;
  description: string;
  difficulty: 'baja' | 'media' | 'alta' | null;
  distanceLabel: string | null;
  durationLabel: string | null;
  mapX: number | null;
  mapY: number | null;
  latitude: number | null;
  longitude: number | null;
  status: Publication;
  sortOrder: number;
  updatedAt: string;
  incidentCount: number;
};

export type PointKind = 'kit' | 'auxilio' | 'riesgo' | 'acceso' | 'mirador' | 'referencia' | 'otro' | 'senal';

/** The version of the visitor download and when it was published (null before migration 003). */
export type CatalogRelease = { version: string; publishedAt: string | null };

export type Kit = {
  contents: string;
  positionLabel: string;
  nearbyLabel: string;
  stockStatus: 'sin_confirmar' | 'verificado' | 'incompleto';
  lastCheckedAt: string | null;
};

export type Point = {
  id: string;
  trailId: string | null;
  category: 'lugar' | 'senal';
  kind: PointKind;
  name: string;
  summary: string;
  description: string;
  mapX: number | null;
  mapY: number | null;
  latitude: number | null;
  longitude: number | null;
  status: Publication;
  sortOrder: number;
  updatedAt: string;
  incidentCount: number;
  kit: Kit | null;
};

export type GeoLayer = 'rutas' | 'lugares' | 'senales';

export type ContentIcon = 'signpost' | 'water' | 'battery' | 'weather' | 'shield' | 'map' | 'alert' | 'folder';

export type SafetyContent = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  body: string;
  icon: ContentIcon;
  placement: 'lista' | 'destacado';
  status: Publication;
  sortOrder: number;
  revision: number;
  publishedAt: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

export type MonthlyPoint = { key?: string; label: string; value: number };

export type Dashboard = {
  generatedAt: string;
  kpis: {
    openIncidents: number;
    unassigned: number;
    last24h: number;
    activeRescuers: number;
    availableRescuers: number;
  };
  services: { api: 'ok'; database: 'ok' | 'error'; databaseLatencyMs: number };
  monthly: MonthlyPoint[];
  recent: Incident[];
};

export type Report = {
  range: '30' | '90' | 'anio';
  status: 'todos' | 'abiertos' | 'cerrados';
  from: string;
  to: string;
  totals: { incidents: number; closed: number; open: number; falseAlarms: number };
  averageAcceptMinutes: number | null;
  averageCloseMinutes: number | null;
  series: MonthlyPoint[];
  byCategory: { category: IncidentCategory; label: string; total: number }[];
};

export type AppSettings = {
  sessionHours: number;
  rescuerVisibility: 'propios' | 'equipo' | 'todos';
  sosDefaultPriority: IncidentPriority;
};

export type ServiceStatus = {
  id: string;
  name: string;
  detail: string;
  state: 'activo' | 'error' | 'parcial';
};

export type AuditItem = {
  id: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  detail: string | null;
  actorName: string | null;
  createdAt: string;
};
