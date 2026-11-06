import { defineConfig, devices } from '@playwright/test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Die Tests arbeiten auf einer Kopie des Demo-Vaults, damit sie Dateien anlegen dürfen.
// Die Konfiguration wird auch in den Test-Prozessen geladen; die Umgebungsvariable sorgt dafür,
// dass alle dieselbe Kopie benutzen.
if (!process.env.CORTEX_E2E_VAULT) {
  // Frischer Build-Ordner für den Testserver: Ein alter Turbopack-Cache (z. B. nach neuen Routen) lässt Seiten
  // im Dev-Modus in einer Schleife neu laden („HMR hash mismatch“).
  rmSync(path.resolve(import.meta.dirname, '.next-e2e'), { recursive: true, force: true });
  const root = mkdtempSync(path.join(tmpdir(), 'cortex-e2e-'));
  const vault = path.join(root, 'demo-vault');
  cpSync(path.resolve(import.meta.dirname, '../../demo-vault'), vault, { recursive: true });
  process.env.CORTEX_E2E_VAULT = vault;
  process.env.CORTEX_E2E_DATA = path.join(root, 'data');
}

const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /screens\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    // Nur über „pnpm screens“: erzeugt die Abnahme-Screenshots in docs/screens/.
    { name: 'screens', testMatch: /screens\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `pnpm exec next dev --port ${PORT}`,
    url: `http://localhost:${PORT}/api/notes`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VAULT_PATH: process.env.CORTEX_E2E_VAULT!,
      CORTEX_DATA_DIR: process.env.CORTEX_E2E_DATA!,
      CORTEX_HISTORY_DIR: `${process.env.CORTEX_E2E_DATA!}-history`,
      // Eigener Build-Ordner, damit ein laufendes `pnpm dev` nicht gestört wird.
      CORTEX_DIST_DIR: '.next-e2e',
      // Erfundene GitHub-Daten statt echter API-Aufrufe.
      CORTEX_GITHUB: 'mock',
      // Gespielte KI statt Claude: kein Schlüssel, keine Kosten, feste Antworten über die echten Werkzeuge.
      CORTEX_AI: 'mock',
      // Erfundene Kurse statt Yahoo.
      CORTEX_MARKET: 'mock',
      // Erfundene Lagebild-Folge (der Player läuft in Cortex, lädt nichts von GitHub Pages).
      CORTEX_LAGEBILD: 'mock',
      CORTEX_LAGEBILD_URL: `http://localhost:${PORT}/lagebild-player-test/`,
      // Erfundene Jobfinder-Daten statt jobs.db aus GitHub.
      CORTEX_AGENTS: 'mock',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
