import { CheckCircle2, Clock, Download, TriangleAlert } from '../components/icons';
import { useState } from 'react';

import { IncidentChart } from '../components/incident-chart';
import { Button, Card, ChipGroup, Notice, PageHead } from '../components/ui';
import { tableStyles } from '../components/ui-styles';
import { formatDateTime } from '../constants/incident-status';
import { useApi } from '../hooks/use-api';
import { useSession } from '../hooks/use-session';
import { apiDownload } from '../services/api';
import type { Report } from '../types/models';
import styles from './pages.module.css';

type Range = Report['range'];
type Status = Report['status'];

const RANGE_LABEL: Record<Range, string> = { '30': 'últimos 30 días', '90': 'últimos 90 días', anio: 'año en curso' };

/**
 * A07 · Reports. Indicators are calculated by the API from the incidents and their
 * history. "Exportar CSV" downloads exactly the rows of the selected period and
 * status, generated on the server.
 */
export function ReportsPage() {
  const { token, notify } = useSession();
  const [range, setRange] = useState<Range>('30');
  const [status, setStatus] = useState<Status>('todos');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const { data, error } = useApi<Report>(`/admin/reports?range=${range}&status=${status}`, 30_000);

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const filename = await apiDownload(
        `/admin/reports/incidents.csv?range=${range}&status=${status}`,
        token,
        'incidentes.csv',
      );
      notify(`Se descargó ${filename}.`);
    } catch (caught) {
      setExportError(caught instanceof Error ? caught.message : 'No se pudo generar el archivo.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={styles.stack}>
      <PageHead title="Reportes" subtitle="Indicadores de actividad y respuesta" />

      <div className={styles.toolbar}>
        <ChipGroup
          label="Periodo del reporte"
          value={range}
          onChange={setRange}
          options={[
            { value: '30', label: 'Últimos 30 días' },
            { value: '90', label: 'Últimos 90 días' },
            { value: 'anio', label: 'Año en curso' },
          ]}
          extra={
            <Button icon={<Download size={18} aria-hidden />} onClick={() => void exportCsv()} disabled={exporting}>
              {exporting ? 'Generando…' : 'Exportar CSV'}
            </Button>
          }
        />
        <ChipGroup
          label="Estado de los incidentes"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'abiertos', label: 'Abiertos' },
            { value: 'cerrados', label: 'Cerrados' },
          ]}
        />
      </div>

      {error ? <Notice tone="warning">{error.message}</Notice> : null}
      {exportError ? <Notice tone="danger">{exportError}</Notice> : null}

      <div className={styles.kpiGrid}>
        <Metric icon={<TriangleAlert size={18} color="var(--admin)" />} label="Incidentes" value={data ? String(data.totals.incidents) : '—'} color="var(--admin)" />
        <Metric
          icon={<Clock size={18} color="var(--info)" />}
          label="Tiempo medio de aceptación"
          value={data?.averageAcceptMinutes != null ? `${Math.round(data.averageAcceptMinutes)} min` : '—'}
          color="var(--info)"
        />
        <Metric icon={<CheckCircle2 size={18} color="var(--success)" />} label="Cerrados" value={data ? String(data.totals.closed) : '—'} color="var(--success)" />
      </div>

      <Card>
        <IncidentChart data={data?.series ?? []} title={`Incidentes por periodo, ${RANGE_LABEL[range].toLocaleLowerCase('es-MX')}`} showDemoTag={false} />
      </Card>

      {data && data.byCategory.length > 0 ? (
        <Card flush>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <caption className="sr-only">Incidentes por categoría</caption>
              <thead>
                <tr>
                  <th scope="col">Categoría</th>
                  <th scope="col">Incidentes</th>
                </tr>
              </thead>
              <tbody>
                {data.byCategory.map((row) => (
                  <tr key={row.category}>
                    <td>{row.label}</td>
                    <td>{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <div className={styles.highlight}>
        <h2 className={styles.highlightTitle}>Cómo se calculan</h2>
        <p className={styles.highlightBody}>
          Periodo del {data ? formatDateTime(data.from) : '—'} al {data ? formatDateTime(data.to) : '—'}. El tiempo de
          aceptación va de la recepción en el servidor a la aceptación de un rescatista
          {data?.averageCloseMinutes != null ? `; el cierre promedio tomó ${Math.round(data.averageCloseMinutes)} min` : ''}.
          {data ? ` Falsas alarmas: ${data.totals.falseAlarms}.` : ''}
        </p>
      </div>

      <Notice tone="admin">
        El CSV contiene los incidentes de prueba del periodo y estado seleccionados, con horas en
        la zona horaria del parque. No incluye coordenadas ni descripciones de los visitantes.
      </Notice>
    </div>
  );
}

function Metric({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className={styles.kpiCard}>
      <div className={styles.kpiHead}>
        {icon}
        {label}
      </div>
      <div className={styles.kpiValue} style={{ color }}>
        {value}
      </div>
    </div>
  );
}
