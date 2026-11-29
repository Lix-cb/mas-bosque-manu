/** Date and time helpers. Server timestamps are UTC; they are shown in the phone's time zone. */

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  return `${date.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' })} ${formatTime(iso)}`;
}

export function ageLabel(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'Hace un momento';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} h ${minutes % 60} min`;
  return `Hace ${Math.floor(hours / 24)} d`;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es-MX')
    .trim();
}

/**
 * Server summaries join facts with a middle dot ("Ruta de muestra · Pendiente de validar");
 * the screens show them as sentences.
 */
export function asSentences(text: string): string {
  return text
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase('es-MX') + part.slice(1))
    .join('. ');
}
