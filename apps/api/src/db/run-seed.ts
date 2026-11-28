import type { ResultSetHeader } from 'mysql2/promise';

import type { DbConfig } from '../config.ts';
import { openAdminConnection } from './migrate.ts';
import { buildSeedStatements, type SeedPasswords } from './seed.ts';

/** Runs the seed in one transaction. Returns how many rows were actually inserted. */
export async function runSeed(db: DbConfig, passwords: SeedPasswords): Promise<{ statements: number; inserted: number }> {
  const statements = await buildSeedStatements(passwords);
  const conn = await openAdminConnection(db, true);
  let inserted = 0;
  try {
    await conn.beginTransaction();
    for (const sql of statements) {
      const [result] = await conn.query<ResultSetHeader>(sql);
      // 1 = inserted, 0 = the row already existed and was left untouched.
      if (result.affectedRows === 1) inserted += 1;
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    await conn.end();
  }
  return { statements: statements.length, inserted };
}
