// Git-Historie für Schreibvorgänge von Cortex (IDEEN.md, D10).
// Das Git-Verzeichnis liegt außerhalb des Vaults (nicht in Dropbox), im Vault entsteht keine Datei.
// Versioniert werden nur Dateien, die Cortex anfasst: vorher der Stand auf der Platte, danach die Änderung.

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface History {
  /** Vor einer Änderung: aktuellen Stand der Datei sichern (auch Änderungen vom iPad). */
  snapshot(relPath: string): Promise<void>;
  /** Nach einer Änderung: Commit mit „cortex: <Aktion>“. Gibt den Commit-Hash zurück. */
  commit(relPath: string, action: string): Promise<string>;
  /** Letzte Commits, neueste zuerst. */
  log(limit?: number): Promise<{ hash: string; date: string; message: string }[]>;
}

export class HistoryError extends Error {}

export function createHistory(options: { gitDir: string; workTree: string }): History {
  // Fester Befehlsname (nicht als Variable): sonst zieht der Next-Build das ganze Projekt in die Server-Ausgabe.
  const base = [
    `--git-dir=${options.gitDir}`,
    `--work-tree=${options.workTree}`,
    '-c',
    'user.name=Cortex',
    '-c',
    'user.email=cortex@localhost',
    '-c',
    'core.autocrlf=false',
    '-c',
    'core.quotepath=false',
    '-c',
    'commit.gpgsign=false',
  ];

  const run = (args: string[], allowCodes: number[] = [0]): Promise<{ code: number; stdout: string }> =>
    new Promise((resolve, reject) => {
      execFile('git', [...base, ...args], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
        const code = err ? (typeof err.code === 'number' ? err.code : -1) : 0;
        if (err && (code === -1 || !allowCodes.includes(code))) {
          const missing = (err as NodeJS.ErrnoException).code === 'ENOENT';
          reject(new HistoryError(missing ? 'Git ist nicht installiert oder nicht im PATH' : stderr.trim() || err.message));
          return;
        }
        resolve({ code, stdout: stdout.trim() });
      });
    });

  let ready: Promise<void> | null = null;
  const ensure = () => {
    ready ??= (async () => {
      if (existsSync(options.gitDir)) return;
      mkdirSync(dirname(options.gitDir), { recursive: true });
      await new Promise<void>((resolve, reject) => {
        execFile('git', ['init', '--bare', '--quiet', options.gitDir], { windowsHide: true }, (err, _o, stderr) =>
          err ? reject(new HistoryError(stderr.trim() || err.message)) : resolve(),
        );
      });
    })().catch((err: unknown) => {
      ready = null;
      throw err;
    });
    return ready;
  };

  const hasStaged = async () => (await run(['diff', '--cached', '--quiet'], [0, 1])).code === 1;

  return {
    async snapshot(relPath) {
      await ensure();
      if (!existsSync(`${options.workTree}/${relPath}`)) return;
      await run(['add', '--', relPath]);
      if (await hasStaged()) await run(['commit', '--quiet', '-m', `cortex: Stand vor Änderung (${relPath})`]);
    },
    async commit(relPath, action) {
      await ensure();
      await run(['add', '--all', '--', relPath]);
      if (await hasStaged()) await run(['commit', '--quiet', '-m', `cortex: ${action}`]);
      return (await run(['rev-parse', 'HEAD'])).stdout;
    },
    async log(limit = 20) {
      await ensure();
      const res = await run(['log', `-${limit}`, '--format=%H%x09%cI%x09%s'], [0, 128]);
      if (res.code !== 0 || !res.stdout) return [];
      return res.stdout.split('\n').map((l) => {
        const [hash = '', date = '', message = ''] = l.split('\t');
        return { hash, date, message };
      });
    },
  };
}
