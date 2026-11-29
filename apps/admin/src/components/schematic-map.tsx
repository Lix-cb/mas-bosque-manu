import styles from './schematic-map.module.css';

/** A marker on the plan. x and y go from 0 to 1 and are not geographic coordinates. */
export type MapPoint = {
  id: string;
  name: string;
  detail: string;
  x: number;
  y: number;
  muted?: boolean;
};

/**
 * Schematic plan for A05, used when the geographic map is not available. No map SDK
 * and no projected coordinates: drawn contours, markers at the plan positions stored in
 * the database, and the "Plano esquemático" label drawn on the canvas.
 */
export function SchematicMap({
  points,
  selectedId,
  onSelect,
  layerLabel,
}: {
  points: MapPoint[];
  selectedId: string | null;
  onSelect: (point: MapPoint) => void;
  layerLabel: string;
}) {
  return (
    <div className={styles.map}>
      <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" className={styles.canvas} aria-hidden>
        <rect x={0} y={0} width={600} height={300} fill="var(--map-ground)" />
        <path d="M-10 104 L110 82 L210 146 L320 126 L500 86 L610 108" stroke="var(--jal-line)" strokeWidth={2} fill="none" />
        <path d="M-10 238 L140 216 L260 250 L390 222 L540 186 L610 198" stroke="var(--jal-line)" strokeWidth={2} fill="none" />
        <path d="M80 220 L170 198 L220 162 L290 152 L380 140 L450 112 L520 62" stroke="var(--obsidian)" strokeWidth={3} strokeDasharray="12 7" fill="none" />
      </svg>

      <span className={styles.layerChip}>{layerLabel}</span>

      {points.map((point) => (
        <button
          key={point.id}
          type="button"
          className={`${styles.pin} ${selectedId === point.id ? styles.pinSelected : ''}`}
          style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%`, opacity: point.muted ? 0.5 : 1 }}
          onClick={() => onSelect(point)}
          aria-pressed={selectedId === point.id}
          aria-label={`${point.name}. ${point.detail}`}
          title={point.name}
        >
          <span className={styles.pinDot} aria-hidden />
        </button>
      ))}

      <span className={styles.disclaimer}>Plano esquemático. No es cartografía.</span>
    </div>
  );
}
