// Cortex für den Alltag (IDEEN.md B1): Produktions-Build in eigenem Ordner (.next-prod), dann starten.
// Stabiler und schneller als `pnpm dev` (kein Neuladen, keine Turbopack-Caches). Nach jedem Update neu bauen.
//   pnpm cortex           baut und startet auf http://localhost:3000
//   pnpm cortex --start   startet ohne neu zu bauen (nur wenn schon gebaut)

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const env = { ...process.env, CORTEX_DIST_DIR: '.next-prod', NEXT_TELEMETRY_DISABLED: '1' };
// Unter Windows ist pnpm eine .cmd-Datei, die Node nur über die Shell startet.
const opts = { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' };

const onlyStart = process.argv.includes('--start');
const built = existsSync(path.join(root, 'apps/web/.next-prod/BUILD_ID'));

if (!onlyStart || !built) {
  console.log('Cortex wird gebaut (etwa eine Minute) …');
  const build = spawnSync('pnpm', ['--filter', '@cortex/web', 'exec', 'next', 'build'], opts);
  if (build.status !== 0) {
    console.error('Build fehlgeschlagen, Cortex startet nicht.');
    process.exit(build.status ?? 1);
  }
}

console.log(`Cortex startet auf http://localhost:${process.env.PORT || '3000'} (Beenden mit Strg + C)`);
const port = process.env.PORT || '3000';
const server = spawn('pnpm', ['--filter', '@cortex/web', 'exec', 'next', 'start', '--port', port], opts);
server.on('exit', (code) => process.exit(code ?? 0));
