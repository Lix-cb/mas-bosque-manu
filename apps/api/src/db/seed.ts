import { format } from 'mysql2/promise';

import { hashPassword } from '../lib/passwords.ts';

/**
 * Reproducible test data. Every row is keyed on a stable id, slug, e-mail or action
 * id, and each INSERT ends with a no-op ON DUPLICATE KEY UPDATE, so running the seed
 * again never overwrites or duplicates what the team has captured. (INSERT IGNORE
 * would also hide foreign-key and data errors, which we want to see.)
 *
 * Names come from the Stage 2 screens (Sendero La Mesa, Señal M-03, MBM-0248...).
 * Positions are spots on the schematic plan (0-1), never geographic coordinates.
 */

/** Column used in the no-op update for each seeded table. */
const KEEP_KEY: Record<string, string> = {
  teams: 'id',
  staff: 'id',
  app_settings: 'setting_key',
  trails: 'id',
  points_of_interest: 'id',
  kits: 'point_id',
  safety_contents: 'id',
  incidents: 'id',
  incident_events: 'id',
};

function keepExisting(sql: string): string {
  const table = /^\s*INSERT INTO (\w+)/.exec(sql)?.[1];
  const key = table ? KEEP_KEY[table] : undefined;
  if (!key) throw new Error(`Seed statement for an unexpected table: ${sql.slice(0, 60)}`);
  return `${sql.trim()} ON DUPLICATE KEY UPDATE ${key} = ${key}`;
}

export const SEED_ACCOUNTS = {
  admin: { email: 'admin@bosque.test', displayName: 'Coordinación MBM', teamId: 'coordinacion' },
  alfa: { email: 'rescate.alfa@bosque.test', displayName: 'Operador Alfa', teamId: 'alfa' },
  bravo: { email: 'rescate.bravo@bosque.test', displayName: 'Operador Bravo', teamId: 'bravo' },
} as const;

type AccountKey = keyof typeof SEED_ACCOUNTS;

/** SQL fragment inserted verbatim by mysql2's formatter. */
type Raw = { toSqlString: () => string };

const raw = (sql: string): Raw => ({ toSqlString: () => sql });

/** A timestamp relative to the moment the seed runs, so the data always looks recent. */
const ago = (seconds: number): Raw => raw(`UTC_TIMESTAMP(3) - INTERVAL ${Math.round(seconds)} SECOND`);

const staffId = (key: AccountKey): Raw =>
  raw(format('(SELECT id FROM staff WHERE email = ?)', [SEED_ACCOUNTS[key].email]));

/** Fixed, valid UUIDs for seed events; the unique key on client_action_id dedupes them. */
const seedActionId = (incidentId: number, step: number): string =>
  `00000000-0000-4000-8000-${String(incidentId * 100 + step).padStart(12, '0')}`;

const folioFor = (id: number): string => `MBM-${String(id).padStart(4, '0')}`;

const teams = [
  { id: 'alfa', name: 'Equipo Alfa', note: 'Turno matutino', availability: 'en_linea' },
  { id: 'bravo', name: 'Equipo Bravo', note: 'Turno matutino', availability: 'en_linea' },
  { id: 'charlie', name: 'Equipo Charlie', note: 'Fuera de turno', availability: 'inactivo' },
  { id: 'coordinacion', name: 'Coordinación', note: 'Roles y credenciales', availability: 'gestion' },
];

const trails = [
  {
    id: 'ruta-la-mesa',
    name: 'Sendero La Mesa',
    summary: 'Ruta de muestra · Pendiente de validar',
    description: 'Sendero de muestra con pendiente moderada. Trazo aproximado, pendiente de validación.',
    difficulty: 'media',
    x: 0.3,
    y: 0.62,
    sort: 10,
  },
  {
    id: 'ruta-encino',
    name: 'Circuito del Encino',
    summary: 'Ruta de muestra · Pendiente de validar',
    description: 'Circuito corto de muestra. Longitud y duración por validar.',
    difficulty: 'baja',
    x: 0.52,
    y: 0.44,
    sort: 20,
  },
  {
    id: 'ruta-arroyo',
    name: 'Vereda del Arroyo',
    summary: 'Ruta de muestra · Pendiente de validar',
    description: 'Vereda de muestra junto al cauce. No sustituye la señalización del bosque.',
    difficulty: 'media',
    x: 0.18,
    y: 0.38,
    sort: 30,
  },
];

const points = [
  {
    id: 'kit-la-mesa',
    trailId: 'ruta-la-mesa',
    category: 'lugar',
    kind: 'kit',
    name: 'Kit médico — Sendero La Mesa',
    summary: 'Punto de primeros auxilios · Stock no confirmado',
    description: 'Punto de primeros auxilios destinado a brindar asistencia básica ante lesiones menores.',
    x: 0.74,
    y: 0.45,
    sort: 10,
  },
  {
    id: 'kit-norte',
    trailId: null,
    category: 'lugar',
    kind: 'kit',
    name: 'Kit médico — Acceso Norte',
    summary: 'Punto de primeros auxilios · Stock no confirmado',
    description: 'Punto de primeros auxilios junto al Acceso Norte. Asistencia básica ante lesiones menores.',
    x: 0.42,
    y: 0.74,
    sort: 20,
  },
  {
    id: 'mirador-tepopote',
    trailId: null,
    category: 'lugar',
    kind: 'mirador',
    name: 'Mirador El Tepopote',
    summary: 'Punto de referencia · Posición aproximada',
    description: 'Mirador de muestra sobre el valle. Posición aproximada.',
    x: 0.84,
    y: 0.56,
    sort: 30,
  },
  {
    id: 'acceso-norte',
    trailId: null,
    category: 'lugar',
    kind: 'acceso',
    name: 'Acceso Norte',
    summary: 'Entrada de muestra · Pendiente de validar',
    description: 'Acceso de muestra al área. Horario y disponibilidad por validar.',
    x: 0.36,
    y: 0.82,
    sort: 40,
  },
  {
    id: 'senal-m03',
    trailId: 'ruta-la-mesa',
    category: 'senal',
    kind: 'senal',
    name: 'Señal M-03',
    summary: 'Señal de muestra · Pendiente de validar',
    description: 'Cruce de muestra junto al Sendero La Mesa. Posición aproximada, pendiente de validación.',
    x: 0.26,
    y: 0.56,
    sort: 10,
  },
  {
    id: 'senal-m07',
    trailId: 'ruta-encino',
    category: 'senal',
    kind: 'senal',
    name: 'Señal M-07',
    summary: 'Señal de muestra · Pendiente de validar',
    description: 'Bifurcación de muestra hacia el Circuito del Encino. Pendiente de validación.',
    x: 0.6,
    y: 0.66,
    sort: 20,
  },
  {
    id: 'senal-m12',
    trailId: null,
    category: 'senal',
    kind: 'senal',
    name: 'Señal M-12',
    summary: 'Señal de muestra · Pendiente de validar',
    description: 'Punto de reunión de muestra. Ubicación por confirmar en campo.',
    x: 0.66,
    y: 0.2,
    sort: 30,
  },
];

const kits = [
  {
    pointId: 'kit-la-mesa',
    contents: 'Posible contenido: vendas, gasas, antisépticos y material básico de curación.',
    // The coordinates are the approximate values printed on the Stage 2 mockup (V12).
    positionLabel: 'Posición aproximada del diseño: 20.6511, −103.5586 · por validar',
    nearbyLabel: 'Cerca de Señal M-03 · ubicación por validar',
  },
  {
    pointId: 'kit-norte',
    contents: 'Posible contenido: vendas, gasas, antisépticos y material básico de curación.',
    positionLabel: 'Posición por validar en campo',
    nearbyLabel: 'Junto al Acceso Norte · ubicación por validar',
  },
];

const contents = [
  {
    slug: 'sigue-rutas-senalizadas',
    icon: 'signpost',
    placement: 'lista',
    status: 'publicado',
    title: 'Sigue las rutas señalizadas',
    summary: 'Evita atajos y zonas restringidas',
    body: 'Evita atajos y zonas restringidas. El plano de la aplicación es esquemático: no lo uses para orientarte.',
    sort: 10,
  },
  {
    slug: 'lleva-suficiente-agua',
    icon: 'water',
    placement: 'lista',
    status: 'publicado',
    title: 'Lleva suficiente agua',
    summary: 'Hidratación durante el recorrido',
    body: 'Planea la cantidad para tu recorrido y las condiciones de calor.',
    sort: 20,
  },
  {
    slug: 'cuida-tu-bateria',
    icon: 'battery',
    placement: 'lista',
    status: 'publicado',
    title: 'Cuida tu batería',
    summary: 'Energía para pedir ayuda',
    body: 'Reduce el brillo y cierra aplicaciones que no necesites.',
    sort: 30,
  },
  {
    slug: 'revisa-el-clima',
    icon: 'weather',
    placement: 'lista',
    status: 'publicado',
    title: 'Revisa el clima',
    summary: 'Condiciones de riesgo',
    body: 'Evita exponerte a tormentas, incendios o condiciones de riesgo.',
    sort: 40,
  },
  {
    slug: 'si-el-sos-no-se-transmite',
    icon: 'alert',
    placement: 'destacado',
    status: 'publicado',
    title: 'Si el SOS no se transmite',
    summary: 'Qué hacer si no hay confirmación',
    body:
      'No asumas que alguien recibió tu alerta. Si es seguro, intenta comunicarte por un medio disponible y pide apoyo a una persona cercana. Mantente lejos de riesgos y conserva batería; no te desplaces solo para buscar señal si eso te expone.',
    sort: 50,
  },
  {
    slug: 'en-una-emergencia',
    icon: 'alert',
    placement: 'lista',
    status: 'borrador',
    title: 'En una emergencia',
    summary: 'Qué hacer ante falta de señal',
    body:
      'No asumas que alguien recibió tu alerta. Si es seguro, comunícate por un medio disponible y pide apoyo a una persona cercana.',
    sort: 60,
  },
  {
    slug: 'consejos-de-clima',
    icon: 'folder',
    placement: 'lista',
    status: 'borrador',
    title: 'Consejos de clima',
    summary: 'Actualización pendiente',
    body: 'Evita exponerte a tormentas, incendios o condiciones de riesgo. Contenido pendiente de revisión.',
    sort: 70,
  },
];

const settings = [
  { key: 'session_hours', value: '12' },
  { key: 'rescuer_visibility', value: 'equipo' },
  { key: 'sos_default_priority', value: 'alta' },
];

type Status = 'nueva' | 'recibido' | 'despachado' | 'en_sitio' | 'evacuado' | 'cerrado';

type SeedEvent = {
  type: 'creado' | 'aceptado' | 'asignado' | 'estado' | 'cierre';
  from: Status | null;
  to: Status | null;
  actor: 'visitante' | 'rescatista' | 'administrador' | 'sistema';
  staff: AccountKey | null;
  note: string | null;
  /** Seconds after the incident was received. */
  offset: number;
};

type SeedIncident = {
  id: number;
  title: string;
  summary: string;
  category: 'lesion' | 'caida' | 'rescate' | 'consulta' | 'otro';
  priority: 'alta' | 'media' | 'baja';
  status: Status;
  description: string | null;
  zone: string;
  trailId: string | null;
  pointId: string | null;
  /** Seconds before the seed runs. */
  receivedAgo: number;
  assignee: AccountKey | null;
  resolution: 'atendido_en_sitio' | 'evacuado' | 'falsa_alarma' | 'duplicado' | 'sin_contacto' | null;
  events: SeedEvent[];
};

const minutes = (value: number) => value * 60;

/** Builds the event list for an incident that went through the regular flow. */
function flowEvents(
  steps: Status[],
  staff: AccountKey,
  times: number[],
  closingNote: string | null,
): SeedEvent[] {
  const events: SeedEvent[] = [
    { type: 'creado', from: null, to: 'nueva', actor: 'sistema', staff: null, note: 'Incidente de prueba cargado por la semilla', offset: 0 },
  ];
  let previous: Status = 'nueva';
  steps.forEach((status, index) => {
    const isAccept = status === 'recibido';
    const isClose = status === 'cerrado';
    events.push({
      type: isAccept ? 'aceptado' : isClose ? 'cierre' : 'estado',
      from: previous,
      to: status,
      actor: 'rescatista',
      staff,
      note: isClose ? closingNote : null,
      offset: times[index],
    });
    previous = status;
  });
  return events;
}

/** Incidents shown in the Stage 2 frames (R02–R07, A02–A03). */
function designIncidents(): SeedIncident[] {
  return [
    {
      id: 245,
      title: 'Reporte sin seguimiento',
      summary: 'Solicitud sin descripción · Acceso Norte',
      category: 'otro',
      priority: 'baja',
      status: 'cerrado',
      description: 'Solicitud sin descripción adjunta; cerrada sin acción.',
      zone: 'Acceso Norte',
      trailId: null,
      pointId: 'acceso-norte',
      receivedAgo: minutes(190),
      assignee: null,
      resolution: 'sin_contacto',
      events: [
        { type: 'creado', from: null, to: 'nueva', actor: 'sistema', staff: null, note: 'Incidente de prueba cargado por la semilla', offset: 0 },
        { type: 'cierre', from: 'nueva', to: 'cerrado', actor: 'administrador', staff: 'admin', note: 'Sin contacto con la persona que reportó.', offset: minutes(34) },
      ],
    },
    {
      id: 246,
      title: 'Deshidratación reportada',
      summary: 'Deshidratación reportada · Mirador',
      category: 'lesion',
      priority: 'media',
      status: 'cerrado',
      description: 'Atención en sitio; traslado al acceso más cercano.',
      zone: 'Mirador El Tepopote',
      trailId: null,
      pointId: 'mirador-tepopote',
      receivedAgo: minutes(145),
      assignee: 'alfa',
      resolution: 'evacuado',
      events: flowEvents(
        ['recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'],
        'alfa',
        [minutes(4), minutes(16), minutes(41), minutes(64), minutes(80)],
        'Evacuación completada sin incidentes.',
      ),
    },
    {
      id: 247,
      title: 'Consulta de ruta',
      summary: 'Consulta de ruta · Circuito del Encino',
      category: 'consulta',
      priority: 'baja',
      status: 'cerrado',
      description: 'Consulta atendida sin traslado.',
      zone: 'Circuito del Encino',
      trailId: 'ruta-encino',
      pointId: null,
      receivedAgo: minutes(103),
      assignee: 'alfa',
      resolution: 'atendido_en_sitio',
      events: flowEvents(
        ['recibido', 'despachado', 'en_sitio', 'cerrado'],
        'alfa',
        [minutes(3), minutes(6), minutes(11), minutes(13)],
        'Orientación brindada en sitio.',
      ),
    },
    {
      id: 248,
      title: 'Ciclista lesionado',
      summary: 'Lesión durante ciclismo · La Mesa',
      category: 'lesion',
      priority: 'alta',
      status: 'nueva',
      description: 'Posible lesión; requiere ayuda para evacuar.',
      zone: 'Sendero La Mesa',
      trailId: 'ruta-la-mesa',
      pointId: null,
      receivedAgo: minutes(12),
      assignee: null,
      resolution: null,
      events: [
        { type: 'creado', from: null, to: 'nueva', actor: 'sistema', staff: null, note: 'Incidente de prueba cargado por la semilla', offset: 0 },
      ],
    },
    {
      id: 249,
      title: 'Caída en sendero',
      summary: 'Caída reportada · Acceso Norte',
      category: 'caida',
      priority: 'media',
      status: 'despachado',
      description: 'Caída reportada por un tercero; estado por confirmar.',
      zone: 'Acceso Norte',
      trailId: null,
      pointId: 'acceso-norte',
      receivedAgo: minutes(18),
      assignee: 'alfa',
      resolution: null,
      events: flowEvents(['recibido', 'despachado'], 'alfa', [minutes(2), minutes(6)], null),
    },
    {
      id: 250,
      title: 'Solicitud sin detalle',
      summary: 'Solicitud de ayuda · Señal M-07',
      category: 'otro',
      priority: 'baja',
      status: 'nueva',
      description: null,
      zone: 'Señal M-07',
      trailId: null,
      pointId: 'senal-m07',
      receivedAgo: minutes(9),
      assignee: null,
      resolution: null,
      events: [
        { type: 'creado', from: null, to: 'nueva', actor: 'sistema', staff: null, note: 'Incidente de prueba cargado por la semilla', offset: 0 },
      ],
    },
    {
      id: 251,
      title: 'Persona en zona alta',
      summary: 'Rescate en zona alta · Vereda del Arroyo',
      category: 'rescate',
      priority: 'alta',
      status: 'en_sitio',
      description: 'Persona sin posibilidad de descenso autónomo.',
      zone: 'Vereda del Arroyo',
      trailId: 'ruta-arroyo',
      pointId: null,
      receivedAgo: minutes(54),
      assignee: 'bravo',
      resolution: null,
      events: flowEvents(
        ['recibido', 'despachado', 'en_sitio'],
        'bravo',
        [minutes(4), minutes(17), minutes(36)],
        null,
      ),
    },
  ];
}

/** Deterministic pseudo-random numbers, so every run produces the same history. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Closed test incidents from previous months, so charts and reports have history. */
function historicalIncidents(): SeedIncident[] {
  const random = mulberry32(20261203);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));

  const kinds = [
    { category: 'lesion', title: 'Lesión en sendero', priority: 'alta' },
    { category: 'caida', title: 'Caída reportada', priority: 'media' },
    { category: 'rescate', title: 'Persona desorientada', priority: 'alta' },
    { category: 'consulta', title: 'Consulta de ruta', priority: 'baja' },
    { category: 'otro', title: 'Solicitud sin detalle', priority: 'baja' },
  ] as const;
  const places = [
    { zone: 'Sendero La Mesa', trailId: 'ruta-la-mesa', pointId: null },
    { zone: 'Circuito del Encino', trailId: 'ruta-encino', pointId: null },
    { zone: 'Vereda del Arroyo', trailId: 'ruta-arroyo', pointId: null },
    { zone: 'Mirador El Tepopote', trailId: null, pointId: 'mirador-tepopote' },
    { zone: 'Acceso Norte', trailId: null, pointId: 'acceso-norte' },
    { zone: 'Señal M-03', trailId: null, pointId: 'senal-m03' },
  ];

  // Incidents per month, oldest first (seven months before the current one).
  const perMonth = [8, 12, 10, 16, 11, 9, 13];
  const total = perMonth.reduce((sum, value) => sum + value, 0);
  let nextId = 245 - total;
  const result: SeedIncident[] = [];

  perMonth.forEach((count, index) => {
    const monthsAgo = perMonth.length - index;
    for (let n = 0; n < count; n += 1) {
      const kind = pick(kinds);
      const place = pick(places);
      const staff: AccountKey = random() < 0.5 ? 'alfa' : 'bravo';
      const daysAgo = (monthsAgo - 1) * 30 + between(2, 29);
      const receivedAgo = daysAgo * 86400 + between(8, 17) * 3600 + between(0, 3599);
      const falseAlarm = random() < 0.12;
      const evacuated = !falseAlarm && random() < 0.3;

      const accept = minutes(between(2, 14));
      const dispatch = accept + minutes(between(1, 6));
      const onSite = dispatch + minutes(between(8, 30));
      const evac = onSite + minutes(between(10, 35));
      const close = (evacuated ? evac : onSite) + minutes(between(5, 25));

      let events: SeedEvent[];
      let resolution: SeedIncident['resolution'];
      if (falseAlarm) {
        resolution = 'falsa_alarma';
        events = [
          { type: 'creado', from: null, to: 'nueva', actor: 'sistema', staff: null, note: 'Incidente de prueba cargado por la semilla', offset: 0 },
          { type: 'aceptado', from: 'nueva', to: 'recibido', actor: 'rescatista', staff, note: null, offset: accept },
          { type: 'cierre', from: 'recibido', to: 'cerrado', actor: 'administrador', staff: 'admin', note: 'Falsa alarma confirmada por radio.', offset: accept + minutes(9) },
        ];
      } else if (evacuated) {
        resolution = 'evacuado';
        events = flowEvents(['recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'], staff, [accept, dispatch, onSite, evac, close], 'Evacuación completada.');
      } else {
        resolution = 'atendido_en_sitio';
        events = flowEvents(['recibido', 'despachado', 'en_sitio', 'cerrado'], staff, [accept, dispatch, onSite, close], 'Atención en sitio sin traslado.');
      }

      result.push({
        id: nextId,
        title: kind.title,
        summary: `${kind.title} · ${place.zone}`,
        category: kind.category,
        priority: kind.priority,
        status: 'cerrado',
        description: 'Registro histórico de prueba.',
        zone: place.zone,
        trailId: place.trailId,
        pointId: place.pointId,
        receivedAgo,
        assignee: staff,
        resolution,
        events,
      });
      nextId += 1;
    }
  });

  return result;
}

function incidentStatements(incident: SeedIncident): string[] {
  const at = (offset: number) => ago(incident.receivedAgo - offset);
  const acceptEvent = incident.events.find((event) => event.type === 'aceptado');
  const closeEvent = incident.events.find((event) => event.type === 'cierre');
  const team = incident.assignee ? SEED_ACCOUNTS[incident.assignee].teamId : null;

  const statements = [
    format(
      `INSERT INTO incidents
        (id, folio, source, channel, is_test, title, summary, category, priority, status, description,
         zone_label, trail_id, point_id, reported_at, received_at, assigned_staff_id, assigned_team_id,
         accepted_at, closed_at, resolution, version)
       VALUES (?, ?, 'semilla', 'semilla', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        incident.id,
        folioFor(incident.id),
        incident.title,
        incident.summary,
        incident.category,
        incident.priority,
        incident.status,
        incident.description,
        incident.zone,
        incident.trailId,
        incident.pointId,
        at(0),
        at(0),
        incident.assignee ? staffId(incident.assignee) : null,
        team,
        acceptEvent ? at(acceptEvent.offset) : null,
        closeEvent ? at(closeEvent.offset) : null,
        incident.resolution,
        incident.events.length,
      ],
    ),
  ];

  incident.events.forEach((event, index) => {
    statements.push(
      format(
        `INSERT INTO incident_events
          (incident_id, event_type, from_status, to_status, actor_type, actor_staff_id, note, client_action_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          incident.id,
          event.type,
          event.from,
          event.to,
          event.actor,
          event.staff ? staffId(event.staff) : null,
          event.note,
          seedActionId(incident.id, index + 1),
          at(event.offset),
        ],
      ),
    );
  });

  return statements;
}

export type SeedPasswords = { admin: string; rescuer: string };

/** Returns the seed as a list of standalone SQL statements. */
export async function buildSeedStatements(passwords: SeedPasswords): Promise<string[]> {
  const statements: string[] = [];

  for (const team of teams) {
    statements.push(
      format('INSERT INTO teams (id, name, note, availability) VALUES (?, ?, ?, ?)', [
        team.id,
        team.name,
        team.note,
        team.availability,
      ]),
    );
  }

  for (const key of Object.keys(SEED_ACCOUNTS) as AccountKey[]) {
    const account = SEED_ACCOUNTS[key];
    const role = key === 'admin' ? 'administrador' : 'rescatista';
    const hash = await hashPassword(key === 'admin' ? passwords.admin : passwords.rescuer);
    statements.push(
      format(
        'INSERT INTO staff (email, display_name, role, team_id, password_hash) VALUES (?, ?, ?, ?, ?)',
        [account.email, account.displayName, role, account.teamId, hash],
      ),
    );
  }

  for (const setting of settings) {
    statements.push(
      format('INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)', [setting.key, setting.value]),
    );
  }

  for (const trail of trails) {
    statements.push(
      format(
        `INSERT INTO trails (id, name, summary, description, difficulty, map_x, map_y, status, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'publicado', ?)`,
        [trail.id, trail.name, trail.summary, trail.description, trail.difficulty, trail.x, trail.y, trail.sort],
      ),
    );
  }

  for (const point of points) {
    statements.push(
      format(
        `INSERT INTO points_of_interest
          (id, trail_id, category, kind, name, summary, description, map_x, map_y, status, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicado', ?)`,
        [
          point.id,
          point.trailId,
          point.category,
          point.kind,
          point.name,
          point.summary,
          point.description,
          point.x,
          point.y,
          point.sort,
        ],
      ),
    );
  }

  for (const kit of kits) {
    statements.push(
      format(
        `INSERT INTO kits (point_id, contents, position_label, nearby_label, stock_status)
         VALUES (?, ?, ?, ?, 'sin_confirmar')`,
        [kit.pointId, kit.contents, kit.positionLabel, kit.nearbyLabel],
      ),
    );
  }

  for (const content of contents) {
    statements.push(
      format(
        `INSERT INTO safety_contents
          (slug, title, summary, body, icon, placement, status, sort_order, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          content.slug,
          content.title,
          content.summary,
          content.body,
          content.icon,
          content.placement,
          content.status,
          content.sort,
          content.status === 'publicado' ? raw('UTC_TIMESTAMP(3)') : null,
        ],
      ),
    );
  }

  for (const incident of [...historicalIncidents(), ...designIncidents()]) {
    statements.push(...incidentStatements(incident));
  }

  return statements.map(keepExisting);
}
