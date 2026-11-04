import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';
import path from 'node:path';

// Die .env liegt im Repo-Wurzelordner, nicht in apps/web.
const repoRoot = path.resolve(process.cwd(), '../..');
loadEnvConfig(repoRoot);

const nextConfig: NextConfig = {
  // Das Vault-Paket wird als TypeScript-Quelle eingebunden.
  transpilePackages: ['@cortex/vault'],
  // Native bzw. dateisystemnahe Pakete nicht bündeln.
  serverExternalPackages: ['better-sqlite3', 'chokidar'],
  // Ohne Telemetrie-Hinweis und ohne „X-Powered-By“.
  poweredByHeader: false,
  // Kein schwebendes Next-Symbol über der Sidebar. Fehler zeigt Next trotzdem an.
  devIndicators: false,
};

export default nextConfig;
