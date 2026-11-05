// Dashboard-Notiz: Karten anpinnen und lösen, Watchlist setzen, mit Commit.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { addCard, createVault, emptyDashboard, parseDashboard, removeCard, setWatchlist } from '../src';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

const card = (id: string) => ({ id, pinnedAt: '2026-11-05T18:00:00.000Z', visual: { type: 'kpis', title: id, items: [] } });

describe('Dateiformat', () => {
  it('pinnt an, setzt die Watchlist und löst wieder', () => {
    let c = emptyDashboard('2026-11-05');
    c = addCard(c, card('k-1'), '2026-11-05');
    c = addCard(c, card('k-2'), '2026-11-06');
    c = setWatchlist(c, ['^GDAXI', 'BTC-EUR'], '2026-11-06');
    const parsed = parseDashboard(c);
    expect(parsed.watchlist).toEqual(['^GDAXI', 'BTC-EUR']);
    expect(parsed.cards.map((x) => x.id)).toEqual(['k-1', 'k-2']);
    expect(c).toContain('aktualisiert: 2026-11-06');
    expect(c).toMatch(/## Watchlist\n\n```cortex-watchlist\n\["\^GDAXI","BTC-EUR"\]\n```\n\n## Angepinnt\n\n```cortex-card\n/);

    c = setWatchlist(c, ['^GDAXI'], '2026-11-06');
    expect(parseDashboard(c).watchlist).toEqual(['^GDAXI']);
    c = removeCard(c, 'k-1', '2026-11-07');
    expect(parseDashboard(c).cards.map((x) => x.id)).toEqual(['k-2']);
    expect(() => removeCard(c, 'k-1', '2026-11-07')).toThrow();
    expect(() => addCard(c, card('k-2'), '2026-11-07')).toThrow();
  });

  it('übergeht kaputte Blöcke, ohne sie zu löschen', () => {
    const c = '# D\n\n```cortex-card\n{kaputt\n```\n\n```cortex-card\n{"id":"k-9","visual":{}}\n```\n';
    const parsed = parseDashboard(c);
    expect(parsed).toMatchObject({ broken: 1, cards: [{ id: 'k-9' }] });
    expect(removeCard(c, 'k-9', '2026-11-05')).toContain('{kaputt');
  });
});

describe('Dashboard im Vault', () => {
  it('legt die Notiz beim ersten Pin an und committet jede Änderung', async () => {
    const root = mkdtempSync(join(tmpdir(), 'cortex-dash-'));
    const vaultPath = join(root, 'vault');
    mkdirSync(vaultPath, { recursive: true });
    writeFileSync(join(vaultPath, 'a.md'), '# A\n');
    const gitDir = join(root, 'history.git');
    const vault = createVault({ vaultPath, dbPath: join(root, 'index.db'), watch: false, historyDir: gitDir });
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    cleanups.push(() => vault.close());
    await vault.ready;

    expect(await vault.dashboard()).toMatchObject({ exists: false, cards: [], watchlist: null });
    await vault.pinCard(card('k-1'), 'DAX · 6 Monate');
    await vault.setWatchlist(['^GDAXI'], 'Watchlist: ^GDAXI hinzugefügt');
    const d = await vault.dashboard();
    expect(d).toMatchObject({ exists: true, path: 'outputs/cortex/dashboard.md', watchlist: ['^GDAXI'], cards: [{ id: 'k-1' }] });
    expect(readFileSync(join(vaultPath, 'outputs/cortex/dashboard.md'), 'utf8')).toMatch(/^---\ntyp: dashboard\n/);
    await vault.unpinCard('k-1');
    expect((await vault.dashboard()).cards).toEqual([]);
    const log = execFileSync('git', [`--git-dir=${gitDir}`, 'log', '--format=%s'], { encoding: 'utf8' })
      .trim()
      .split('\n');
    expect(log).toEqual([
      'cortex: Karte gelöst',
      'cortex: Watchlist: ^GDAXI hinzugefügt',
      'cortex: Karte angepinnt: DAX · 6 Monate',
    ]);
    // Die Notiz ist im Index (z. B. für die Suche), als eigener Typ ohne Pflichtfelder
    expect(vault.get('outputs/cortex/dashboard.md')).toMatchObject({ kind: 'dashboard', issues: [] });
  });
});
