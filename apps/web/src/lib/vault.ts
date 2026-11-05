import 'server-only';

import { PARSER_VERSION, createVault, type Vault } from '@cortex/vault';
import { createHash } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

export interface VaultConfig {
  vaultPath: string;
  dbPath: string;
  /** Git-Verzeichnis der Schreib-Historie, außerhalb des Vaults und außerhalb von .cortex/. */
  historyDir: string;
  vaultName: string;
  isDemo: boolean;
}

export const TIME_ZONE = process.env.CORTEX_TIMEZONE?.trim() || 'Europe/Vienna';

/** Sucht den Repo-Wurzelordner (dort liegen .env, demo-vault und .cortex). */
function findRepoRoot(start = process.cwd()): string {
  let dir = start;
  while (true) {
    if (existsSync(path.join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start, '../..');
    dir = parent;
  }
}

export function vaultConfig(): VaultConfig {
  const root = findRepoRoot();
  const demo = path.join(root, 'demo-vault');
  const raw = process.env.VAULT_PATH?.trim();
  const vaultPath = raw ? path.resolve(root, raw) : demo;
  const dataDir = path.resolve(root, process.env.CORTEX_DATA_DIR?.trim() || '.cortex');
  const historyRoot = path.resolve(root, process.env.CORTEX_HISTORY_DIR?.trim() || '.cortex-history');
  // Eigener Index und eigene Historie je Vault, damit ein Wechsel nichts vermischt.
  const id = createHash('sha1').update(vaultPath).digest('hex').slice(0, 10);
  return {
    vaultPath,
    dbPath: path.join(dataDir, `index-${id}.db`),
    historyDir: path.join(historyRoot, `${path.basename(vaultPath).replace(/[^\w.-]+/g, '-')}-${id}.git`),
    vaultName: path.basename(vaultPath),
    isDemo: vaultPath === demo,
  };
}

export class VaultNotFoundError extends Error {
  constructor(readonly vaultPath: string) {
    super(`Vault nicht gefunden: ${vaultPath}`);
  }
}

// Ein Vault-Service pro Server-Prozess. globalThis überlebt das Neuladen der Module im Dev-Modus.
const holder = globalThis as unknown as { __cortexVault?: { key: string; promise: Promise<Vault> } };

// Erhöhen, wenn sich die Schnittstelle des Vault-Service ändert: Im Dev-Modus wird der alte Dienst dann ersetzt.
const SERVICE_VERSION = 6;

export function getVault(): Promise<Vault> {
  const cfg = vaultConfig();
  const key = `${cfg.dbPath}|${cfg.historyDir}|${SERVICE_VERSION}|${PARSER_VERSION}`;
  const current = holder.__cortexVault;
  if (current?.key === key) return current.promise;
  if (current) current.promise.then((v) => v.close()).catch(() => undefined);

  const promise = (async () => {
    if (!existsSync(cfg.vaultPath) || !statSync(cfg.vaultPath).isDirectory()) {
      throw new VaultNotFoundError(cfg.vaultPath);
    }
    const vault = createVault({
      vaultPath: cfg.vaultPath,
      dbPath: cfg.dbPath,
      historyDir: cfg.historyDir,
      goalsPath: process.env.CORTEX_GOALS_PATH?.trim() || 'me/ziele.md',
      timeZone: TIME_ZONE,
      calendarDir: process.env.CORTEX_CALENDAR_DIR?.trim() || 'outputs/kalender',
      dashboardPath: process.env.CORTEX_DASHBOARD_PATH?.trim() || 'outputs/cortex/dashboard.md',
      polling: process.env.CORTEX_WATCH_POLLING === '1',
    });
    await vault.ready;
    return vault;
  })();

  holder.__cortexVault = { key, promise };
  // Nach einem Fehler beim nächsten Aufruf neu versuchen (z. B. Pfad korrigiert).
  promise.catch(() => {
    if (holder.__cortexVault?.promise === promise) holder.__cortexVault = undefined;
  });
  return promise;
}
