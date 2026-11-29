import { useState } from 'react';

import type { MonthlyPoint } from '../types/models';
import { Button, Tag } from './ui';
import styles from './incident-chart.module.css';

/**
 * "Incidentes por periodo" bar chart (A02 and A07). A single series in ink, so the
 * title names it and there is no legend; the height carries the magnitude and the
 * value of the hovered or focused month is written above its bar. "Ver tabla" gives
 * every exact value.
 */
export function IncidentChart({
  data,
  title = 'Incidentes por periodo',
  showDemoTag = true,
}: {
  data: MonthlyPoint[];
  title?: string;
  showDemoTag?: boolean;
}) {
  const [showTable, setShowTable] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  const max = Math.max(...data.map((point) => point.value), 1);
  const latest = data[data.length - 1]?.label ?? null;

  return (
    <div>
      <div className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
        {showDemoTag ? <Tag tone="warning">Prueba local</Tag> : null}
        <Button kind="ghost" onClick={() => setShowTable((value) => !value)}>
          {showTable ? 'Ver gráfico' : 'Ver tabla'}
        </Button>
      </div>

      {showTable ? (
        <table className={styles.table}>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col">Incidentes</th>
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.key ?? point.label}>
                <th scope="row">{point.label}</th>
                <td>{point.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className={styles.wrapper}>
          <div className={styles.plot}>
            {data.map((point) => {
              const height = point.value === 0 ? 0 : Math.max((point.value / max) * 100, 4);
              const active = hovered === point.label;
              return (
                <button
                  key={point.key ?? point.label}
                  type="button"
                  className={styles.column}
                  onMouseEnter={() => setHovered(point.label)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(point.label)}
                  onBlur={() => setHovered(null)}
                  aria-label={`${point.label}: ${point.value} incidentes`}
                >
                  <span className={styles.barArea}>
                    <span className={`${styles.value} ${active ? styles.valueActive : ''}`} style={{ bottom: `${height}%` }} aria-hidden>
                      {point.value}
                    </span>
                    <span
                      className={`${styles.bar} ${point.label === latest ? styles.barLatest : ''} ${active ? styles.barActive : ''}`}
                      style={{ height: `${height}%` }}
                      aria-hidden
                    />
                  </span>
                  <span className={styles.axisLabel}>{point.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className={styles.footnote}>Incidentes registrados en la base de datos. El último periodo, con contorno, llega hasta hoy.</p>
    </div>
  );
}
