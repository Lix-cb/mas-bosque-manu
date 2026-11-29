import { SCENARIO, type GeoPoint } from './park-geo';

/**
 * One fictional but plausible moment of the park, shared by the three proposals so
 * they are compared on the same content: Saturday 28 November, 10:24. The park
 * published a new risk zone at 10:12, a visitor sent an SOS at 10:22 and nobody has
 * taken it yet. Every record is sample data of the local test.
 */

export const NOW = '10:24';
export const TODAY = 'sáb 28 nov';
export const TODAY_LONG = 'Sábado 28 de noviembre';

// Geometry helpers (metres on the local plane of park-geo).

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Compass bearing from a to b in degrees, 0 = north. */
export function bearing(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return ((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + 360) % 360;
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export function compass(deg: number): string {
  return POINTS[Math.round(deg / 45) % 8];
}

/** No-break space: a number never ends a line apart from its unit ("3.0 km", "±12 m"). */
export const NB = '\u00A0';

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres / 10) * 10}${NB}m`;
  return `${(metres / 1000).toFixed(1)}${NB}km`;
}

export function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(4)}°${NB}${lat >= 0 ? 'N' : 'S'}`;
}

export function formatLon(lon: number): string {
  return `${Math.abs(lon).toFixed(4)}°${NB}${lon >= 0 ? 'E' : 'O'}`;
}

/** "±12 m" kept on one line. */
export const accuracy = (metres: number) => `±${metres}${NB}m`;

/** 20°39′01″ */
export function formatDms(value: number): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Math.round((minFloat - min) * 60);
  return `${deg}°${String(min).padStart(2, '0')}′${String(sec).padStart(2, '0')}″`;
}

// Park catalog (what the admin publishes and the phones keep offline).

export type PlaceKind = 'kit' | 'auxilio' | 'riesgo' | 'acceso' | 'mirador' | 'senal';

export type Place = {
  id: string;
  kind: PlaceKind;
  name: string;
  /** Short label for maps. */
  label: string;
  pos: GeoPoint;
  note: string;
  isNew?: boolean;
};

export const KIND_LABEL: Record<PlaceKind, string> = {
  kit: 'Kit médico',
  auxilio: 'Punto de auxilio',
  riesgo: 'Zona de riesgo',
  acceso: 'Acceso',
  mirador: 'Mirador',
  senal: 'Señal',
};

const P = SCENARIO.places;

export const PLACES: Place[] = [
  { id: 'kit-la-mesa', kind: 'kit', name: 'Kit médico — Sendero La Mesa', label: 'Kit La Mesa', pos: P.kitLaMesa, note: 'Stock no confirmado' },
  { id: 'senal-m03', kind: 'senal', name: 'Señal M-03', label: 'M-03', pos: P.senalM03, note: 'Cruce · pendiente de validar' },
  {
    id: 'riesgo-ladera',
    kind: 'riesgo',
    name: 'Ladera con deslave',
    label: 'Deslave',
    pos: P.riesgoLadera,
    note: 'Publicada hoy a las 10:12',
    isNew: true,
  },
  { id: 'senal-m07', kind: 'senal', name: 'Señal M-07', label: 'M-07', pos: P.senalM07, note: 'Bifurcación · pendiente de validar' },
  { id: 'senal-m12', kind: 'senal', name: 'Señal M-12', label: 'M-12', pos: P.senalM12, note: 'Punto de reunión por confirmar' },
  { id: 'mirador-tepopote', kind: 'mirador', name: 'Mirador El Tepopote', label: 'Tepopote', pos: P.miradorTepopote, note: 'Posición aproximada' },
  { id: 'acceso-norte', kind: 'acceso', name: 'Acceso Norte', label: 'Acceso Norte', pos: P.accesoNorte, note: 'Horario por validar' },
  { id: 'kit-norte', kind: 'kit', name: 'Kit médico — Acceso Norte', label: 'Kit Norte', pos: P.kitNorte, note: 'Stock no confirmado' },
  { id: 'auxilio-norte', kind: 'auxilio', name: 'Punto de auxilio — Acceso Norte', label: 'Auxilio', pos: P.auxilioNorte, note: 'Atención en horario del parque' },
];

export const placeById = (id: string): Place => {
  const place = PLACES.find((p) => p.id === id);
  if (!place) throw new Error(id);
  return place;
};

// Visitor phone.

export const VISITOR = {
  pos: SCENARIO.visitor,
  accuracyM: 8,
  gpsAge: 'hace 4 s',
  server: 'Servidor del parque',
  pack: { version: '7c3e', publishedAt: '28 nov, 10:12', downloadedAt: '10:15' },
  update: {
    publishedAt: '10:12',
    counts: '1 nueva · 1 modificada',
    items: [
      { kind: 'riesgo' as PlaceKind, change: 'Nueva', name: 'Zona de riesgo · Ladera con deslave' },
      { kind: 'kit' as PlaceKind, change: 'Modificado', name: 'Kit médico — Sendero La Mesa' },
    ],
  },
};

/**
 * The same moment without the park server, the state each proposal must still describe
 * truthfully: a request saved on the phone is not a request received by the park.
 */
export const OFFLINE = {
  visitor: {
    accuracyM: 14,
    gpsAge: 'hace 6 s',
    request: { label: 'Solicitud de las 10:23', state: 'Guardada en este teléfono, sin enviar', retry: 'Se reintenta sola al volver la conexión' },
  },
  // The cached list must be later than the newest alert it holds (MBM-0253, 10:22).
  rescuer: { lastSync: '10:23:10', ago: 'hace 1 min', pending: 'MBM-0251 · En sitio' },
  panel: { since: '10:23', dataAt: '10:22:58' },
};

/** Places sorted by distance from the visitor. */
export function nearVisitor() {
  return PLACES.map((place) => ({
    place,
    metres: distance(VISITOR.pos, place.pos),
    deg: bearing(VISITOR.pos, place.pos),
  })).sort((a, b) => a.metres - b.metres);
}

// Incidents (as the server returns them to rescuers and the panel).

export type Priority = 'alta' | 'media' | 'baja';
export type Status = 'nueva' | 'recibido' | 'despachado' | 'en_sitio' | 'evacuado' | 'cerrado';

export const STATUS_LABEL: Record<Status, string> = {
  nueva: 'Nueva',
  recibido: 'Recibido',
  despachado: 'Despachado',
  en_sitio: 'En sitio',
  evacuado: 'Evacuado',
  cerrado: 'Cerrado',
};

export const PRIORITY_LABEL: Record<Priority, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' };

export type Incident = {
  folio: string;
  title: string;
  category: string;
  priority: Priority;
  status: Status;
  reference: string;
  receivedAt: string;
  ageMin: number;
  assignee: { name: string; team: string; me: boolean } | null;
  accuracyM: number;
  pos: GeoPoint;
  steps: Partial<Record<Status, string>>;
};

const I = SCENARIO.incidents;

export const INCIDENTS: Incident[] = [
  {
    folio: 'MBM-0253',
    title: 'Ciclista lesionado',
    category: 'Lesión',
    priority: 'alta',
    status: 'nueva',
    reference: 'Señal M-07',
    receivedAt: '10:22',
    ageMin: 2,
    assignee: null,
    accuracyM: 12,
    pos: I['MBM-0253'],
    steps: { nueva: '10:22' },
  },
  {
    folio: 'MBM-0251',
    title: 'Caída en descenso',
    category: 'Caída',
    priority: 'alta',
    status: 'despachado',
    reference: 'Kit médico — Sendero La Mesa',
    receivedAt: '10:06',
    ageMin: 18,
    assignee: { name: 'Operador Alfa', team: 'Equipo Alfa', me: true },
    accuracyM: 9,
    pos: I['MBM-0251'],
    steps: { nueva: '10:06', recibido: '10:08', despachado: '10:10' },
  },
  {
    folio: 'MBM-0250',
    title: 'Persona desorientada',
    category: 'Rescate',
    priority: 'media',
    status: 'recibido',
    reference: 'Mirador El Tepopote',
    receivedAt: '09:50',
    ageMin: 34,
    assignee: { name: 'Operador Bravo', team: 'Equipo Bravo', me: false },
    accuracyM: 25,
    pos: I['MBM-0250'],
    steps: { nueva: '09:50', recibido: '09:53' },
  },
  {
    folio: 'MBM-0249',
    title: 'Solicitud de orientación',
    category: 'Consulta',
    priority: 'baja',
    status: 'en_sitio',
    reference: 'Acceso Norte',
    receivedAt: '09:32',
    ageMin: 52,
    assignee: { name: 'Operador Bravo', team: 'Equipo Bravo', me: false },
    accuracyM: 6,
    pos: I['MBM-0249'],
    steps: { nueva: '09:32', recibido: '09:35', despachado: '09:38', en_sitio: '09:55' },
  },
];

export const CYCLE: Status[] = ['nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'];

// Rescuer phone.

export const RESCUER = {
  name: 'Operador Alfa',
  team: 'Equipo Alfa',
  availability: 'En turno',
  pos: SCENARIO.rescuer,
  lastSync: '10:24:16',
  syncAgo: 'hace 8 s',
};

export function rescuerDistance(incident: Incident): number {
  return distance(RESCUER.pos, incident.pos);
}

// Panel.

export const PANEL = {
  user: 'Coordinación MBM',
  initials: 'CM',
  updated: '10:24:16',
  kpis: {
    open: 4,
    unassigned: 1,
    unassignedSince: '10:22',
    teamsOn: 2,
    teamsTotal: 3,
    acceptMedian: '3 min',
    last24h: 6,
    dbMs: 12,
  },
  /** Open incidents at the end of each hour from 05 h; the 10 h value is now. */
  openByHour: [
    { hour: '05', open: 0 },
    { hour: '06', open: 0 },
    { hour: '07', open: 0 },
    { hour: '08', open: 0 },
    { hour: '09', open: 2 },
    { hour: '10', open: 4 },
  ],
  teams: [
    { name: 'Equipo Alfa', state: 'En línea', open: 1 },
    { name: 'Equipo Bravo', state: 'En línea', open: 2 },
    { name: 'Equipo Charlie', state: 'Fuera de turno', open: 0 },
  ],
  release: { version: '7c3e', publishedAt: '10:12', by: 'Coordinación MBM', drafts: 1 },
  activity: [
    { time: '10:22', text: 'MBM-0253 recibido desde la app del visitante' },
    { time: '10:12', text: 'Mapa publicado: zona de riesgo «Ladera con deslave»' },
    { time: '10:10', text: 'MBM-0251 despachado por Operador Alfa' },
    { time: '09:55', text: 'MBM-0249 en sitio, Operador Bravo' },
  ],
};

export const NAV = ['Panel general', 'Incidentes', 'Rescatistas', 'Mapas y puntos', 'Contenido', 'Reportes', 'Configuración'] as const;
