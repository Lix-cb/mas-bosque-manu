import type { ContentPack, PackPoint, PackTip, PackTrail } from './content-pack';

/**
 * What changed between the copy saved on the phone and a newer one from the server,
 * for the "Mapa actualizado" notice. Pure functions: no storage and no network, so the
 * API tests run them against the real server.
 */

export type ChangeKind = 'nuevo' | 'modificado' | 'retirado';

export type PackChange = {
  /** Same key as the catalog entry, e.g. "point:kit-la-mesa". */
  key: string;
  type: 'trail' | 'point';
  id: string;
  /** 'ruta' for trails, the point kind otherwise. */
  kind: string;
  category: 'rutas' | 'lugares' | 'senales';
  name: string;
  change: ChangeKind;
  /** It has a validated position, so it can be shown on the map. */
  located: boolean;
};

export type PackUpdate = {
  /** Version of the copy these changes lead to. */
  version: string;
  /** When the park published that version (null if the server did not say). */
  publishedAt: string | null;
  /** When this phone received it. */
  receivedAt: string;
  changes: PackChange[];
  /** Safety tips added, edited or removed (ids). */
  tips: string[];
};

const CHANGE_ORDER: Record<ChangeKind, number> = { nuevo: 0, modificado: 1, retirado: 2 };

/** Risk zones that are still on the map come first; then new, edited, removed. */
function sortChanges(changes: PackChange[]): PackChange[] {
  const rank = (change: PackChange) => (change.kind === 'riesgo' && change.change !== 'retirado' ? 0 : 1);
  return [...changes].sort(
    (a, b) =>
      rank(a) - rank(b) || CHANGE_ORDER[a.change] - CHANGE_ORDER[b.change] || a.name.localeCompare(b.name, 'es-MX'),
  );
}

// The trail a point belongs to is left out: retiring a trail would otherwise list every
// point on it as edited.
function trailSnapshot(trail: PackTrail): string {
  return JSON.stringify([
    trail.name,
    trail.summary,
    trail.description,
    trail.difficulty,
    trail.distanceLabel,
    trail.durationLabel,
    trail.mapX,
    trail.mapY,
    trail.latitude ?? null,
    trail.longitude ?? null,
  ]);
}

function pointSnapshot(point: PackPoint): string {
  return JSON.stringify([
    point.category,
    point.kind,
    point.name,
    point.summary,
    point.description,
    point.mapX,
    point.mapY,
    point.latitude ?? null,
    point.longitude ?? null,
    point.kit
      ? [point.kit.contents, point.kit.positionLabel, point.kit.nearbyLabel, point.kit.stockStatus, point.kit.lastCheckedAt]
      : null,
  ]);
}

function tipSnapshot(tip: PackTip): string {
  return JSON.stringify([tip.title, tip.summary, tip.body, tip.icon, tip.placement, tip.revision]);
}

function trailChange(trail: PackTrail, change: ChangeKind): PackChange {
  return {
    key: `trail:${trail.id}`,
    type: 'trail',
    id: trail.id,
    kind: 'ruta',
    category: 'rutas',
    name: trail.name,
    change,
    located: trail.latitude != null && trail.longitude != null,
  };
}

function pointChange(point: PackPoint, change: ChangeKind): PackChange {
  return {
    key: `point:${point.id}`,
    type: 'point',
    id: point.id,
    kind: point.kind,
    category: point.category === 'senal' ? 'senales' : 'lugares',
    name: point.name,
    change,
    located: point.latitude != null && point.longitude != null,
  };
}

function compare<T extends { id: string }>(
  before: T[],
  after: T[],
  snapshot: (record: T) => string,
  describe: (record: T, change: ChangeKind) => PackChange,
): PackChange[] {
  const previous = new Map(before.map((record) => [record.id, record]));
  const current = new Set(after.map((record) => record.id));
  const changes: PackChange[] = [];
  for (const record of after) {
    const prior = previous.get(record.id);
    if (!prior) changes.push(describe(record, 'nuevo'));
    else if (snapshot(prior) !== snapshot(record)) changes.push(describe(record, 'modificado'));
  }
  for (const record of before) {
    if (!current.has(record.id)) changes.push(describe(record, 'retirado'));
  }
  return changes;
}

/** Trails, places, signs, kits and tips that differ between two copies of the pack. */
export function diffPacks(previous: ContentPack, next: ContentPack): { changes: PackChange[]; tips: string[] } {
  const changes = [
    ...compare(previous.trails, next.trails, trailSnapshot, trailChange),
    ...compare(previous.points, next.points, pointSnapshot, pointChange),
  ];
  const oldTips = new Map(previous.tips.map((tip) => [tip.id, tipSnapshot(tip)]));
  const newTips = new Map(next.tips.map((tip) => [tip.id, tipSnapshot(tip)]));
  const tips = [
    ...[...newTips].filter(([id, snapshot]) => oldTips.get(id) !== snapshot).map(([id]) => id),
    ...[...oldTips.keys()].filter((id) => !newTips.has(id)),
  ];
  return { changes: sortChanges(changes), tips };
}

/**
 * Joins a new update with the one the visitor has not dismissed yet, so the notice
 * describes everything since the last time they looked.
 */
export function mergeUpdates(previous: PackUpdate | null, next: PackUpdate): PackUpdate {
  if (!previous) return { ...next, changes: sortChanges(next.changes) };
  const byKey = new Map(previous.changes.map((change) => [change.key, change]));
  for (const change of next.changes) {
    const before = byKey.get(change.key);
    if (!before) byKey.set(change.key, change);
    // Added and removed again before the visitor saw it: nothing to tell.
    else if (before.change === 'nuevo' && change.change === 'retirado') byKey.delete(change.key);
    // Still new to the visitor, with the latest data.
    else if (before.change === 'nuevo') byKey.set(change.key, { ...change, change: 'nuevo' });
    // Removed and published again: for the visitor it was edited.
    else if (before.change === 'retirado' && change.change === 'nuevo') byKey.set(change.key, { ...change, change: 'modificado' });
    else byKey.set(change.key, change);
  }
  return {
    version: next.version,
    publishedAt: next.publishedAt,
    receivedAt: next.receivedAt,
    changes: sortChanges([...byKey.values()]),
    tips: [...new Set([...previous.tips, ...next.tips])],
  };
}

export function isPackUpdate(value: unknown): value is PackUpdate {
  if (typeof value !== 'object' || value === null) return false;
  const update = value as Partial<PackUpdate>;
  return (
    typeof update.version === 'string' &&
    typeof update.receivedAt === 'string' &&
    Array.isArray(update.changes) &&
    Array.isArray(update.tips)
  );
}

/** "2 nuevos · 1 modificado · consejos actualizados". */
export function describeCounts(update: PackUpdate): string {
  const count = (change: ChangeKind) => update.changes.filter((item) => item.change === change).length;
  const words: [number, string, string][] = [
    [count('nuevo'), 'nuevo', 'nuevos'],
    [count('modificado'), 'modificado', 'modificados'],
    [count('retirado'), 'retirado', 'retirados'],
  ];
  const parts = words.filter(([total]) => total > 0).map(([total, one, many]) => `${total} ${total === 1 ? one : many}`);
  if (update.tips.length > 0) parts.push('consejos actualizados');
  return parts.join(' · ');
}

/** A risk zone was added or edited: the notice asks the visitor to check it before riding. */
export function includesRisk(update: PackUpdate): boolean {
  return update.changes.some((change) => change.kind === 'riesgo' && change.change !== 'retirado');
}
