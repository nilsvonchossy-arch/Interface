import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';
import path from 'node:path';

// Die .env liegt im Repo-Wurzelordner, nicht in apps/web.
// forceReload: Next hat die Umgebung für apps/web schon geladen und gibt sonst nur den Zwischenspeicher zurück.
const repoRoot = path.resolve(process.cwd(), '../..');
loadEnvConfig(repoRoot, undefined, undefined, true);

const nextConfig: NextConfig = {
  // Eigener Ordner für den Testserver von Playwright: Teilen sich zwei Next-Prozesse `.next`, gerät der
  // Turbopack-Cache durcheinander und der Dev-Server lädt jede Seite in einer Schleife neu.
  distDir: process.env.CORTEX_DIST_DIR || '.next',
  // Vault- und KI-Paket werden als TypeScript-Quelle eingebunden.
  transpilePackages: ['@cortex/vault', '@cortex/ai', '@cortex/markets', '@cortex/agents', '@cortex/lagebild', '@cortex/voice'],
  // Native bzw. dateisystemnahe Pakete nicht bündeln.
  serverExternalPackages: ['better-sqlite3', 'chokidar'],
  // Ohne Telemetrie-Hinweis und ohne „X-Powered-By“.
  poweredByHeader: false,
  // Kein schwebendes Next-Symbol über der Sidebar. Fehler zeigt Next trotzdem an.
  devIndicators: false,
  experimental: {
    // Sidebar-Links laden ihre Seiten vorab (prefetch), damit der Seitenwechsel sofort beginnt (Vorlage 4.2).
    // Vorab geladene Seiten gelten höchstens 60 s, danach wird neu geladen.
    staleTimes: { static: 60 },
  },
};

export default nextConfig;
