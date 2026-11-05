// Lighthouse für die Abnahme (Gate Phase 1: alle Kategorien ab 90).
// Vorher in einem zweiten Terminal: pnpm build && pnpm start   (Produktionsmodus, Port 3000)
// Aufruf: pnpm --filter @cortex/web lighthouse [Basis-URL]

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const base = process.argv[2] || 'http://localhost:3000';
const pages = ['/', '/brain', '/design', '/todos', '/projekte', '/ziele', '/uni'];
const out = path.resolve(import.meta.dirname, '../lighthouse');
mkdirSync(out, { recursive: true });

const bin = path.resolve(import.meta.dirname, '../node_modules/.bin/lighthouse' + (process.platform === 'win32' ? '.cmd' : ''));
let failed = false;

for (const page of pages) {
  const name = page === '/' ? 'heute' : page.slice(1);
  const file = path.join(out, name);
  execFileSync(
    bin,
    [
      base + page,
      '--quiet',
      '--chrome-flags=--headless=new --no-sandbox',
      '--only-categories=performance,accessibility,best-practices,seo',
      '--output=json',
      '--output=html',
      `--output-path=${file}`,
    ],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
  const report = JSON.parse(readFileSync(`${file}.report.json`, 'utf8'));
  const scores = Object.fromEntries(Object.entries(report.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  const low = Object.entries(scores).filter(([, v]) => v < 90);
  if (low.length) failed = true;
  console.log(
    `${page.padEnd(8)} ${Object.entries(scores)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ')}${low.length ? '  ← unter 90' : ''}`,
  );
}

console.log(`Berichte: ${out}`);
process.exit(failed ? 1 : 0);
