// Helpers for the backup and restore scripts: they call the mysqldump and mysql
// programs that come with XAMPP (or any MySQL/MariaDB install).
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { API_ROOT, type DbConfig } from '../src/config.ts';

export const BACKUP_DIR = path.join(API_ROOT, 'backups');

/** Only this project's databases can be restored over, never unrelated ones. */
export function isProjectDatabase(name: string): boolean {
  return /^mas_bosque_manu\w*$/.test(name);
}

/**
 * Path of a client program. Order: MYSQL_BIN_DIR from .env → XAMPP's default folder →
 * the program name alone (found through PATH).
 */
export function findTool(name: 'mysqldump' | 'mysql'): string {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const dirs = [process.env.MYSQL_BIN_DIR, 'C:\\xampp\\mysql\\bin'].filter((dir): dir is string => Boolean(dir));
  for (const dir of dirs) {
    const candidate = path.join(dir, exe);
    if (existsSync(candidate)) return candidate;
  }
  return exe;
}

function connectionArgs(db: DbConfig): string[] {
  return [`--host=${db.host}`, `--port=${db.port}`, `--user=${db.user}`, '--default-character-set=utf8mb4'];
}

/** The password goes in MYSQL_PWD so it never shows in the process list. */
function run(tool: string, args: string[], db: DbConfig, stdinFile?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(tool, args, {
      env: { ...process.env, MYSQL_PWD: db.password },
      stdio: [stdinFile ? 'pipe' : 'ignore', 'inherit', 'pipe'],
    });
    let stderr = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on('error', (error: NodeJS.ErrnoException) => {
      reject(
        error.code === 'ENOENT'
          ? new Error(`No se encontró ${tool}. Indica la carpeta en MYSQL_BIN_DIR (.env), por ejemplo C:\\xampp\\mysql\\bin.`)
          : error,
      );
    });
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `${path.basename(tool)} terminó con el código ${code}.`));
    });
    if (stdinFile && child.stdin) {
      const input = createReadStream(stdinFile);
      input.on('error', reject);
      input.pipe(child.stdin);
    }
  });
}

function timestamp(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/** Writes a full SQL dump of one database and returns the file path. */
export async function dumpDatabase(db: DbConfig, label = ''): Promise<string> {
  await mkdir(BACKUP_DIR, { recursive: true });
  const file = path.join(BACKUP_DIR, `${db.database}_${timestamp()}${label ? `_${label}` : ''}.sql`);
  // Without --databases the file has no CREATE DATABASE/USE, so it can be restored
  // into another database (for example, to inspect it before replacing anything).
  await run(
    findTool('mysqldump'),
    [...connectionArgs(db), '--single-transaction', '--quick', '--hex-blob', `--result-file=${file}`, db.database],
    db,
  );
  return file;
}

/** Runs a dump file against one database. Tables in the file replace the existing ones. */
export async function loadDump(db: DbConfig, file: string): Promise<void> {
  await run(findTool('mysql'), [...connectionArgs(db), db.database], db, file);
}
