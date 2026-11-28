import { selectOne, type Queryable, type RowDataPacket } from '../db/pool.ts';

export function slugify(value: string): string {
  const slug = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/g, '');
  return slug || 'registro';
}

/** Appends -2, -3... until the id is free. `table` and `column` are internal constants. */
export async function uniqueSlug(
  db: Queryable,
  table: 'trails' | 'points_of_interest' | 'safety_contents' | 'teams',
  column: 'id' | 'slug',
  base: string,
): Promise<string> {
  let candidate = base;
  for (let n = 2; ; n += 1) {
    const taken = await selectOne<RowDataPacket>(db, `SELECT 1 FROM ${table} WHERE ${column} = ?`, [candidate]);
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
  }
}
