import { createHash } from 'node:crypto';

import { selectRows, type Queryable, type RowDataPacket } from '../db/pool.ts';
import { loadGeo, type GeoCollection } from './geo.ts';

/**
 * Everything the visitor app stores for offline use: published trails, places,
 * signs, kits and safety tips. Drafts and retired records are never included.
 */
export type ContentPackDto = {
  version: string;
  generatedAt: string;
  plan: { kind: 'esquematico'; label: string; source: string };
  /** OpenStreetMap paths and boundary (ODbL); null if the file is not installed. */
  geo: GeoCollection | null;
  trails: {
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
  }[];
  points: {
    id: string;
    trailId: string | null;
    category: 'lugar' | 'senal';
    kind: 'kit' | 'mirador' | 'acceso' | 'senal' | 'otro';
    name: string;
    summary: string;
    description: string;
    mapX: number | null;
    mapY: number | null;
    latitude: number | null;
    longitude: number | null;
    kit: {
      contents: string;
      positionLabel: string;
      nearbyLabel: string;
      stockStatus: 'sin_confirmar' | 'verificado' | 'incompleto';
      lastCheckedAt: string | null;
    } | null;
  }[];
  tips: {
    id: string;
    icon: 'signpost' | 'water' | 'battery' | 'weather' | 'shield' | 'map' | 'alert' | 'folder';
    placement: 'lista' | 'destacado';
    title: string;
    summary: string;
    body: string;
    revision: number;
  }[];
};

type TrailRow = RowDataPacket & {
  id: string;
  name: string;
  summary: string;
  description: string;
  difficulty: 'baja' | 'media' | 'alta' | null;
  distance_label: string | null;
  duration_label: string | null;
  map_x: number | null;
  map_y: number | null;
  latitude: number | null;
  longitude: number | null;
};

type PointRow = RowDataPacket & {
  id: string;
  trail_id: string | null;
  category: 'lugar' | 'senal';
  kind: 'kit' | 'mirador' | 'acceso' | 'senal' | 'otro';
  name: string;
  summary: string;
  description: string;
  map_x: number | null;
  map_y: number | null;
  latitude: number | null;
  longitude: number | null;
  kit_contents: string | null;
  position_label: string | null;
  nearby_label: string | null;
  stock_status: 'sin_confirmar' | 'verificado' | 'incompleto' | null;
  last_checked_at: Date | null;
};

type TipRow = RowDataPacket & {
  slug: string;
  icon: ContentPackDto['tips'][number]['icon'];
  placement: 'lista' | 'destacado';
  title: string;
  summary: string;
  body: string;
  revision: number;
};

export async function buildContentPack(db: Queryable): Promise<ContentPackDto> {
  const trails = await selectRows<TrailRow>(
    db,
    `SELECT id, name, summary, description, difficulty, distance_label, duration_label, map_x, map_y,
            latitude, longitude
       FROM trails WHERE status = 'publicado' ORDER BY sort_order, name`,
  );
  const publishedTrails = new Set(trails.map((trail) => trail.id));

  const points = await selectRows<PointRow>(
    db,
    `SELECT p.id, p.trail_id, p.category, p.kind, p.name, p.summary, p.description, p.map_x, p.map_y,
            p.latitude, p.longitude, k.contents AS kit_contents, k.position_label, k.nearby_label, k.stock_status, k.last_checked_at
       FROM points_of_interest p
       LEFT JOIN kits k ON k.point_id = p.id
      WHERE p.status = 'publicado'
      ORDER BY p.category, p.sort_order, p.name`,
  );

  const tips = await selectRows<TipRow>(
    db,
    `SELECT slug, icon, placement, title, summary, body, revision
       FROM safety_contents WHERE status = 'publicado'
      ORDER BY placement = 'destacado', sort_order, title`,
  );

  const data = {
    plan: {
      kind: 'esquematico' as const,
      label: 'Plano esquemático · no es cartografía',
      source: 'Ilustración del diseño de Más Bosque Manu. Las posiciones son aproximadas y no son coordenadas geográficas.',
    },
    geo: loadGeo()?.data ?? null,
    trails: trails.map((trail) => ({
      id: trail.id,
      name: trail.name,
      summary: trail.summary,
      description: trail.description,
      difficulty: trail.difficulty,
      distanceLabel: trail.distance_label,
      durationLabel: trail.duration_label,
      mapX: trail.map_x,
      mapY: trail.map_y,
      latitude: trail.latitude,
      longitude: trail.longitude,
    })),
    points: points.map((point) => ({
      id: point.id,
      trailId: point.trail_id && publishedTrails.has(point.trail_id) ? point.trail_id : null,
      category: point.category,
      kind: point.kind,
      name: point.name,
      summary: point.summary,
      description: point.description,
      mapX: point.map_x,
      mapY: point.map_y,
      latitude: point.latitude,
      longitude: point.longitude,
      kit:
        point.kind === 'kit' && point.kit_contents !== null
          ? {
              contents: point.kit_contents,
              positionLabel: point.position_label ?? '',
              nearbyLabel: point.nearby_label ?? '',
              stockStatus: point.stock_status ?? 'sin_confirmar',
              lastCheckedAt: point.last_checked_at ? point.last_checked_at.toISOString() : null,
            }
          : null,
    })),
    tips: tips.map((tip) => ({
      id: tip.slug,
      icon: tip.icon,
      placement: tip.placement,
      title: tip.title,
      summary: tip.summary,
      body: tip.body,
      revision: tip.revision,
    })),
  };

  // The version only changes when the published content changes.
  const version = createHash('sha1').update(JSON.stringify(data)).digest('hex').slice(0, 16);
  return { version, generatedAt: new Date().toISOString(), ...data };
}
