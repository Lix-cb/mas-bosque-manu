import { MapPin, Pencil, Plus, Route, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

import { LeafletMap, type MapPin as LeafletPin } from '../components/leaflet-map';
import { SchematicMap, type MapPoint } from '../components/schematic-map';
import { Button, Card, ChipGroup, EmptyState, Field, ListRow, Modal, Notice, PageHead, Tag, type TagTone } from '../components/ui';
import { fieldStyles } from '../components/ui-styles';
import { formatDateTime } from '../constants/incident-status';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import type { GeoLayer, Kit, Point, PointKind, Publication, Trail } from '../types/models';
import styles from './pages.module.css';

const LAYER_LABEL: Record<GeoLayer, string> = { rutas: 'Rutas', lugares: 'Lugares', senales: 'Señales' };
const STATUS_LABEL: Record<Publication, string> = { borrador: 'Borrador', publicado: 'Publicado', retirado: 'Retirado' };
const STATUS_TONE: Record<Publication, TagTone> = { borrador: 'warning', publicado: 'success', retirado: 'neutral' };
const KIND_LABEL: Record<PointKind, string> = { kit: 'Kit médico', mirador: 'Mirador', acceso: 'Acceso', senal: 'Señal', otro: 'Otro lugar' };
const STOCK_LABEL: Record<Kit['stockStatus'], string> = {
  sin_confirmar: 'Stock no confirmado',
  verificado: 'Stock verificado',
  incompleto: 'Stock incompleto',
};

/** Accepts a decimal comma; anything that is not a whole number gives NaN. */
function parseCoordinate(value: string): number {
  const text = value.trim().replace(',', '.');
  return text === '' ? Number.NaN : Number(text);
}

/** One row of the catalog, whichever table it comes from. */
type Entry =
  | { layer: 'rutas'; id: string; record: Trail }
  | { layer: 'lugares' | 'senales'; id: string; record: Point };

/**
 * A05 · Maps and reference points. The catalog lives in the database; publishing
 * makes a record part of the visitor's offline download, drafts stay private and
 * retiring removes it from the download while incidents that mention it keep the
 * reference. Coordinates are entered only for field-validated positions and drawn
 * over OpenStreetMap; the 0–100 % plan position stays for the illustrative map.
 */
export function LocationsPage() {
  const { request, notify } = useSession();
  const { data, error, reload } = useApi<{ trails: Trail[]; points: Point[] }>('/admin/catalog');
  const geo = useApi<unknown>('/public/geo');
  const [layer, setLayer] = useState<GeoLayer>('rutas');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRetired, setShowRetired] = useState(false);
  const [view, setView] = useState<'mapa' | 'plano'>('mapa');
  const [editing, setEditing] = useState<Entry | 'nuevo' | null>(null);
  const [retiring, setRetiring] = useState<Entry | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const entries = useMemo<Entry[]>(() => {
    if (!data) return [];
    const all: Entry[] =
      layer === 'rutas'
        ? data.trails.map((record) => ({ layer: 'rutas', id: record.id, record }))
        : data.points
            .filter((point) => (layer === 'senales' ? point.category === 'senal' : point.category === 'lugar'))
            .map((record) => ({ layer, id: record.id, record }));
    return showRetired ? all : all.filter((entry) => entry.record.status !== 'retirado');
  }, [data, layer, showRetired]);

  const pins: LeafletPin[] = entries.flatMap((entry) =>
    entry.record.latitude !== null && entry.record.longitude !== null
      ? [
          {
            id: entry.id,
            lat: entry.record.latitude,
            lng: entry.record.longitude,
            label: `${entry.record.name} · ${STATUS_LABEL[entry.record.status]}`,
            color: entry.layer === 'senales' ? '#2563EB' : entry.layer === 'rutas' ? '#146B45' : '#D93636',
            muted: entry.record.status !== 'publicado',
          },
        ]
      : [],
  );
  const placed = pins.length;
  const planPoints: MapPoint[] = entries.flatMap((entry) =>
    entry.record.mapX !== null && entry.record.mapY !== null
      ? [
          {
            id: entry.id,
            name: entry.record.name,
            detail: entry.record.summary,
            x: entry.record.mapX,
            y: entry.record.mapY,
            muted: entry.record.status !== 'publicado',
          },
        ]
      : [],
  );
  const selected = entries.find((entry) => entry.id === selectedId) ?? null;
  const trails = data?.trails ?? [];

  const setStatus = async (entry: Entry, status: Publication) => {
    setActionError(null);
    try {
      await request(`/admin/${entry.layer === 'rutas' ? 'trails' : 'points'}/${entry.id}`, { method: 'PATCH', body: { status } });
      notify(
        status === 'publicado'
          ? `«${entry.record.name}» publicado. Los visitantes lo recibirán en su próxima actualización.`
          : status === 'retirado'
            ? `«${entry.record.name}» retirado de la descarga de los visitantes.`
            : `«${entry.record.name}» pasó a borrador.`,
      );
      await reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'No se pudo guardar el cambio.');
    }
  };

  return (
    <div className={styles.stack}>
      <PageHead title="Mapas y referencias" subtitle="Datos geográficos del bosque" />

      <div className={styles.toolbar}>
        <ChipGroup
          label="Capa geográfica"
          value={layer}
          onChange={(value) => {
            setLayer(value);
            setSelectedId(null);
          }}
          options={[
            { value: 'rutas', label: 'Rutas' },
            { value: 'lugares', label: 'Lugares' },
            { value: 'senales', label: 'Señales' },
          ]}
          extra={
            <Button icon={<Plus size={18} aria-hidden />} onClick={() => setEditing('nuevo')}>
              Añadir punto
            </Button>
          }
        />
        <label className={styles.muted} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={showRetired} onChange={(event) => setShowRetired(event.target.checked)} />
          Mostrar retirados
        </label>
      </div>

      {error ? <Notice tone="warning">{error.message}</Notice> : null}
      {actionError ? <Notice tone="danger">{actionError}</Notice> : null}

      <Card>
        <ChipGroup
          label="Vista del mapa"
          value={view}
          onChange={setView}
          options={[
            { value: 'mapa', label: 'Mapa (OpenStreetMap)' },
            { value: 'plano', label: 'Plano ilustrativo' },
          ]}
        />
        {view === 'mapa' ? (
          <>
            <LeafletMap
              geo={geo.data}
              pins={pins}
              onSelect={setSelectedId}
              label={`Mapa de ${LAYER_LABEL[layer].toLocaleLowerCase('es-MX')} sobre OpenStreetMap`}
            />
            <p className={styles.mutedSmall}>
              {placed} de {entries.length} {LAYER_LABEL[layer].toLocaleLowerCase('es-MX')} tienen ubicación validada · los
              marcadores tenues no están publicados · caminos y mapa base © OpenStreetMap contributors (ODbL), sin
              validar por Más Bosque Manu. Para ubicar un punto, edítalo y haz clic en el mapa.
            </p>
          </>
        ) : (
          <>
            <SchematicMap
              points={planPoints}
              selectedId={selectedId}
              onSelect={(point) => setSelectedId(point.id)}
              layerLabel={`${LAYER_LABEL[layer]} · los marcadores tenues no están publicados`}
            />
            <p className={styles.mutedSmall}>
              El plano ilustrativo es lo que ve el visitante cuando su teléfono no tiene la capa de caminos. Sus
              posiciones (0–100 %) no son coordenadas.
            </p>
          </>
        )}
      </Card>

      <div className={styles.splitGrid}>
        <Card>
          <h2 className={styles.sectionTitle}>Capas geográficas</h2>
          <div className={styles.layerLegend}>
            <span className={styles.layerItem}>
              <Route size={19} color="var(--admin)" aria-hidden /> Rutas
            </span>
            <span className={styles.layerItem}>
              <MapPin size={19} color="var(--danger)" aria-hidden /> Lugares y kits
            </span>
            <span className={styles.layerItem}>
              <ShieldCheck size={19} color="var(--info)" aria-hidden /> Señales
            </span>
          </div>
          <p className={styles.mutedSmall}>Solo lo publicado llega a la descarga sin conexión de los visitantes.</p>

          <div style={{ marginTop: 'var(--space-lg)' }}>
            {entries.length === 0 ? (
              <EmptyState
                icon={<MapPin size={32} />}
                title={`Sin ${LAYER_LABEL[layer].toLocaleLowerCase('es-MX')} en el catálogo`}
                body="Añade un registro para poblar esta capa."
                action={<Button onClick={() => setEditing('nuevo')}>Añadir punto</Button>}
              />
            ) : (
              entries.map((entry) => (
                <ListRow
                  key={entry.id}
                  icon={<MapPin size={19} />}
                  title={entry.record.name}
                  detail={`${entry.record.summary || 'Sin resumen'}${entry.record.incidentCount ? ` · ${entry.record.incidentCount} incidentes` : ''}`}
                  right={
                    <div className={styles.inlineActions}>
                      <Tag tone={STATUS_TONE[entry.record.status]}>{STATUS_LABEL[entry.record.status]}</Tag>
                      <Button kind="ghost" onClick={() => setSelectedId(entry.id)}>
                        Ver
                      </Button>
                      <Button kind="ghost" icon={<Pencil size={15} aria-hidden />} onClick={() => setEditing(entry)}>
                        Editar
                      </Button>
                      {entry.record.status === 'publicado' ? (
                        <Button kind="ghost" onClick={() => setRetiring(entry)} title={`Retirar ${entry.record.name}`}>
                          Retirar
                        </Button>
                      ) : (
                        <Button kind="ghost" onClick={() => void setStatus(entry, 'publicado')}>
                          Publicar
                        </Button>
                      )}
                    </div>
                  }
                />
              ))
            )}
          </div>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Detalle del punto</h2>
          {selected ? <EntryDetail entry={selected} trails={trails} /> : (
            <p className={styles.muted}>Selecciona un marcador del mapa o un punto de la lista para ver su ficha.</p>
          )}
        </Card>
      </div>

      <Notice tone="warning">
        El mapa es una ilustración esquemática, no cartografía. Las posiciones son aproximadas
        y no deben usarse para orientarse ni para planear una evacuación.
      </Notice>

      {editing ? (
        <EntryModal
          layer={editing === 'nuevo' ? layer : editing.layer}
          entry={editing === 'nuevo' ? null : editing}
          trails={trails}
          onClose={() => setEditing(null)}
          onSaved={async (message, id) => {
            setEditing(null);
            notify(message);
            await reload();
            setSelectedId(id);
          }}
        />
      ) : null}

      <Modal
        open={retiring !== null}
        title="¿Retirar del catálogo publicado?"
        description={
          retiring
            ? `«${retiring.record.name}» dejará de llegar a la descarga de los visitantes. ${
                retiring.record.incidentCount
                  ? `Los ${retiring.record.incidentCount} incidentes que lo mencionan conservan la referencia.`
                  : 'Puedes volver a publicarlo después.'
              }`
            : undefined
        }
        onClose={() => setRetiring(null)}
        actions={
          <>
            <Button kind="secondary" onClick={() => setRetiring(null)}>
              Cancelar
            </Button>
            <Button
              kind="danger"
              onClick={() => {
                if (retiring) void setStatus(retiring, 'retirado');
                setRetiring(null);
              }}
            >
              Retirar
            </Button>
          </>
        }
      />
    </div>
  );
}

function EntryDetail({ entry, trails }: { entry: Entry; trails: Trail[] }) {
  const record = entry.record;
  const rows: [string, string][] = [
    ['Nombre', record.name],
    ['Capa', LAYER_LABEL[entry.layer]],
    ['Estado', STATUS_LABEL[record.status]],
    [
      'Coordenadas',
      record.latitude !== null && record.longitude !== null
        ? `${record.latitude.toFixed(5)}, ${record.longitude.toFixed(5)}`
        : 'Sin ubicar en el mapa',
    ],
    ['Posición en el plano ilustrativo', record.mapX !== null && record.mapY !== null ? `${Math.round(record.mapX * 100)} %, ${Math.round(record.mapY * 100)} %` : 'Sin posición'],
    ['Incidentes que lo mencionan', String(record.incidentCount)],
    ['Última edición', formatDateTime(record.updatedAt)],
  ];
  if (entry.layer !== 'rutas') {
    const point = entry.record;
    rows.splice(2, 0, ['Tipo', KIND_LABEL[point.kind]]);
    rows.splice(3, 0, ['Ruta', trails.find((trail) => trail.id === point.trailId)?.name ?? 'Ninguna']);
    if (point.kit) {
      rows.push(['Kit', `${STOCK_LABEL[point.kit.stockStatus]}${point.kit.lastCheckedAt ? ` · revisado ${formatDateTime(point.kit.lastCheckedAt)}` : ''}`]);
      rows.push(['Contenido', point.kit.contents]);
    }
  }
  return (
    <>
      <div className={styles.detailList}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.detailRow}>
            <span className={styles.detailKey}>{label}</span>
            <span className={styles.detailValue}>{value}</span>
          </div>
        ))}
      </div>
      <p className={styles.mutedSmall}>{record.description || record.summary}</p>
    </>
  );
}

function EntryModal({
  layer,
  entry,
  trails,
  onClose,
  onSaved,
}: {
  layer: GeoLayer;
  entry: Entry | null;
  trails: Trail[];
  onClose: () => void;
  onSaved: (message: string, id: string) => void | Promise<void>;
}) {
  const { request } = useSession();
  const record = entry?.record;
  const point = entry && entry.layer !== 'rutas' ? entry.record : null;
  const trail = entry && entry.layer === 'rutas' ? entry.record : null;

  const [name, setName] = useState(record?.name ?? '');
  const [summary, setSummary] = useState(record?.summary ?? '');
  const [description, setDescription] = useState(record?.description ?? '');
  const [status, setStatus] = useState<Publication>(record?.status ?? 'borrador');
  const [x, setX] = useState(Math.round((record?.mapX ?? 0.5) * 100));
  const [y, setY] = useState(Math.round((record?.mapY ?? 0.5) * 100));
  const [kind, setKind] = useState<PointKind>(point?.kind ?? (layer === 'senales' ? 'senal' : 'otro'));
  const [trailId, setTrailId] = useState(point?.trailId ?? '');
  const [difficulty, setDifficulty] = useState<Trail['difficulty']>(trail?.difficulty ?? null);
  const [distance, setDistance] = useState(trail?.distanceLabel ?? '');
  const [duration, setDuration] = useState(trail?.durationLabel ?? '');
  const [kitContents, setKitContents] = useState(point?.kit?.contents ?? '');
  const [kitPosition, setKitPosition] = useState(point?.kit?.positionLabel ?? '');
  const [kitNearby, setKitNearby] = useState(point?.kit?.nearbyLabel ?? '');
  const [kitStock, setKitStock] = useState<Kit['stockStatus']>(point?.kit?.stockStatus ?? 'sin_confirmar');
  const [lat, setLat] = useState(record?.latitude != null ? String(record.latitude) : '');
  const [lng, setLng] = useState(record?.longitude != null ? String(record.longitude) : '');
  const geo = useApi<unknown>('/public/geo');
  const pickedLat = parseCoordinate(lat);
  const pickedLng = parseCoordinate(lng);
  const picked = Number.isFinite(pickedLat) && Number.isFinite(pickedLng) ? { lat: pickedLat, lng: pickedLng } : null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isKit = layer === 'lugares' && kind === 'kit';

  const submit = async () => {
    if (name.trim().length < 3) {
      setError('El nombre necesita al menos tres caracteres.');
      return;
    }
    if (isKit && kitContents.trim().length < 3) {
      setError('Describe el contenido del kit.');
      return;
    }
    if ((lat.trim() === '') !== (lng.trim() === '') || (lat.trim() !== '' && !picked)) {
      setError('Escribe latitud y longitud válidas, o deja ambas vacías.');
      return;
    }
    setSaving(true);
    setError(null);
    const common = {
      name: name.trim(),
      summary: summary.trim() || null,
      description: description.trim() || null,
      status,
      mapX: x / 100,
      mapY: y / 100,
      latitude: picked ? picked.lat : null,
      longitude: picked ? picked.lng : null,
    };
    try {
      if (layer === 'rutas') {
        const body = { ...common, difficulty, distanceLabel: distance.trim() || null, durationLabel: duration.trim() || null };
        const result = trail
          ? await request<{ trail: Trail }>(`/admin/trails/${trail.id}`, { method: 'PATCH', body })
          : await request<{ trail: Trail }>('/admin/trails', { body });
        await onSaved(`«${result.trail.name}» guardado como ${STATUS_LABEL[result.trail.status].toLocaleLowerCase('es-MX')}.`, result.trail.id);
      } else {
        const body = {
          ...common,
          category: layer === 'senales' ? 'senal' : 'lugar',
          kind: layer === 'senales' ? 'senal' : kind,
          trailId: trailId || null,
          kit: isKit
            ? {
                contents: kitContents.trim(),
                positionLabel: kitPosition.trim() || null,
                nearbyLabel: kitNearby.trim() || null,
                stockStatus: kitStock,
              }
            : undefined,
        };
        const result = point
          ? await request<{ point: Point }>(`/admin/points/${point.id}`, { method: 'PATCH', body })
          : await request<{ point: Point }>('/admin/points', { body });
        await onSaved(`«${result.point.name}» guardado como ${STATUS_LABEL[result.point.status].toLocaleLowerCase('es-MX')}.`, result.point.id);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={entry ? `Editar «${entry.record.name}»` : `Añadir a «${LAYER_LABEL[layer]}»`}
      description="Ubica el punto solo cuando su posición esté validada en campo. Los caminos del mapa son de OpenStreetMap."
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Nombre" htmlFor="entry-name">
          <input id="entry-name" className={fieldStyles.input} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Señal M-21" />
        </Field>
        <Field label="Resumen" htmlFor="entry-summary">
          <input id="entry-summary" className={fieldStyles.input} value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="Ej. Señal de muestra · Pendiente de validar" />
        </Field>
        <Field label="Descripción" htmlFor="entry-description">
          <textarea id="entry-description" className={fieldStyles.textarea} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>

        {layer === 'rutas' ? (
          <div className={styles.fieldRow}>
            <Field label="Dificultad" htmlFor="entry-difficulty">
              <select
                id="entry-difficulty"
                className={fieldStyles.select}
                value={difficulty ?? ''}
                onChange={(event) => setDifficulty((event.target.value || null) as Trail['difficulty'])}
              >
                <option value="">Sin definir</option>
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
              </select>
            </Field>
            <Field label="Distancia" htmlFor="entry-distance">
              <input id="entry-distance" className={fieldStyles.input} value={distance} onChange={(event) => setDistance(event.target.value)} placeholder="Por validar" />
            </Field>
            <Field label="Duración" htmlFor="entry-duration">
              <input id="entry-duration" className={fieldStyles.input} value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="Por validar" />
            </Field>
          </div>
        ) : (
          <div className={styles.fieldRow}>
            {layer === 'lugares' ? (
              <Field label="Tipo" htmlFor="entry-kind">
                <select id="entry-kind" className={fieldStyles.select} value={kind} onChange={(event) => setKind(event.target.value as PointKind)}>
                  {(['kit', 'mirador', 'acceso', 'otro'] as PointKind[]).map((option) => (
                    <option key={option} value={option}>
                      {KIND_LABEL[option]}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Ruta relacionada" htmlFor="entry-trail">
              <select id="entry-trail" className={fieldStyles.select} value={trailId} onChange={(event) => setTrailId(event.target.value)}>
                <option value="">Ninguna</option>
                {trails.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {isKit ? (
          <>
            <Field label="Contenido del kit" htmlFor="kit-contents">
              <textarea id="kit-contents" className={fieldStyles.textarea} value={kitContents} onChange={(event) => setKitContents(event.target.value)} />
            </Field>
            <div className={styles.fieldRow}>
              <Field label="Referencia de posición" htmlFor="kit-position">
                <input id="kit-position" className={fieldStyles.input} value={kitPosition} onChange={(event) => setKitPosition(event.target.value)} placeholder="Ej. Posición por validar en campo" />
              </Field>
              <Field label="Cerca de" htmlFor="kit-nearby">
                <input id="kit-nearby" className={fieldStyles.input} value={kitNearby} onChange={(event) => setKitNearby(event.target.value)} placeholder="Ej. Junto a la Señal M-03" />
              </Field>
            </div>
            <Field label="Stock" htmlFor="kit-stock">
              <select id="kit-stock" className={fieldStyles.select} value={kitStock} onChange={(event) => setKitStock(event.target.value as Kit['stockStatus'])}>
                {(Object.keys(STOCK_LABEL) as Kit['stockStatus'][]).map((option) => (
                  <option key={option} value={option}>
                    {STOCK_LABEL[option]}
                  </option>
                ))}
              </select>
            </Field>
          </>
        ) : null}

        <Field label="Ubicación en el mapa (haz clic para elegir)" htmlFor="entry-lat">
          <LeafletMap
            geo={geo.data}
            picked={picked}
            focus={record?.latitude != null && record.longitude != null ? { lat: record.latitude, lng: record.longitude, zoom: 15 } : null}
            onPick={(pickedLatitude, pickedLongitude) => {
              setLat(String(pickedLatitude));
              setLng(String(pickedLongitude));
            }}
            height={240}
            label="Mapa para elegir la ubicación del punto"
          />
        </Field>
        <div className={styles.fieldRow}>
          <Field label="Latitud" htmlFor="entry-lat">
            <input id="entry-lat" className={fieldStyles.input} inputMode="decimal" value={lat} onChange={(event) => setLat(event.target.value)} placeholder="20.65110" />
          </Field>
          <Field label="Longitud" htmlFor="entry-lng">
            <input id="entry-lng" className={fieldStyles.input} inputMode="decimal" value={lng} onChange={(event) => setLng(event.target.value)} placeholder="-103.55860" />
          </Field>
        </div>
        {picked ? (
          <Button
            kind="ghost"
            onClick={() => {
              setLat('');
              setLng('');
            }}
          >
            Quitar ubicación
          </Button>
        ) : null}

        <div className={styles.fieldRow}>
          <Field label="Posición en el plano ilustrativo (horizontal)" htmlFor="entry-x">
            <input id="entry-x" type="range" min={0} max={100} value={x} onChange={(event) => setX(Number(event.target.value))} />
            <p className={styles.rangeValue}>{x} %</p>
          </Field>
          <Field label="Posición en el plano ilustrativo (vertical)" htmlFor="entry-y">
            <input id="entry-y" type="range" min={0} max={100} value={y} onChange={(event) => setY(Number(event.target.value))} />
            <p className={styles.rangeValue}>{y} %</p>
          </Field>
        </div>

        <Field label="Estado" htmlFor="entry-status">
          <select id="entry-status" className={fieldStyles.select} value={status} onChange={(event) => setStatus(event.target.value as Publication)}>
            <option value="borrador">Borrador (privado)</option>
            <option value="publicado">Publicado (llega a los visitantes)</option>
            <option value="retirado">Retirado</option>
          </select>
        </Field>

        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}
