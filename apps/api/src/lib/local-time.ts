/**
 * Helpers to group UTC timestamps by local calendar periods. The offset comes from
 * APP_TIMEZONE_OFFSET (Mexico City has used -06:00 all year since 2022).
 */

export const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function offsetMinutes(offset: string): number {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [hours, minutes] = offset.slice(1).split(':').map(Number);
  return sign * (hours * 60 + minutes);
}

/** Shifts a UTC instant so that its UTC fields read as local wall-clock time. */
function shift(date: Date, offset: string): Date {
  return new Date(date.getTime() + offsetMinutes(offset) * 60_000);
}

/** Converts a local wall-clock time (expressed in UTC fields) back to a real instant. */
function unshift(date: Date, offset: string): Date {
  return new Date(date.getTime() - offsetMinutes(offset) * 60_000);
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-11-22 10:24" in local time, for CSV files. */
export function formatLocal(date: Date | null, offset: string): string {
  if (!date) return '';
  const local = shift(date, offset);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())} ${pad(
    local.getUTCHours(),
  )}:${pad(local.getUTCMinutes())}`;
}

export function localDateStamp(date: Date, offset: string): string {
  return formatLocal(date, offset).slice(0, 10);
}

export type Bucket = { key: string; label: string; start: Date; end: Date };

/** Calendar months ending with the current one. */
export function monthBuckets(count: number, offset: string, now = new Date()): Bucket[] {
  const local = shift(now, offset);
  const buckets: Bucket[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    const startLocal = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - back, 1));
    const endLocal = new Date(Date.UTC(startLocal.getUTCFullYear(), startLocal.getUTCMonth() + 1, 1));
    buckets.push({
      key: `${startLocal.getUTCFullYear()}-${pad(startLocal.getUTCMonth() + 1)}`,
      label: MONTH_LABELS[startLocal.getUTCMonth()],
      start: unshift(startLocal, offset),
      end: unshift(endLocal, offset),
    });
  }
  return buckets;
}

/** Months from January of the current local year to the current month. */
export function yearToDateBuckets(offset: string, now = new Date()): Bucket[] {
  const local = shift(now, offset);
  return monthBuckets(local.getUTCMonth() + 1, offset, now);
}

/** Consecutive 7-day periods that end now, labelled by their first day ("27 oct"). */
export function weekBuckets(days: number, offset: string, now = new Date()): Bucket[] {
  const count = Math.ceil(days / 7);
  const buckets: Bucket[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const end = new Date(now.getTime() - index * 7 * 86_400_000);
    const start = new Date(end.getTime() - 7 * 86_400_000);
    const local = shift(start, offset);
    buckets.push({
      key: start.toISOString(),
      label: `${local.getUTCDate()} ${MONTH_LABELS[local.getUTCMonth()].toLowerCase()}`,
      start,
      end,
    });
  }
  return buckets;
}
