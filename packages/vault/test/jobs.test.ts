// Bewerbungen: deutsche Status, Job-Treffer merken (Notiz im Ordner der vorhandenen Bewerbungen), Status setzen.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createVault, jobFileName, jobStatus } from '../src';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

async function setup(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'cortex-jobs-'));
  const vaultPath = join(root, 'vault');
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(vaultPath, rel)), { recursive: true });
    writeFileSync(join(vaultPath, rel), content);
  }
  const gitDir = join(root, 'history.git');
  const vault = createVault({ vaultPath, dbPath: join(root, 'index.db'), watch: false, historyDir: gitDir });
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  cleanups.push(() => vault.close());
  await vault.ready;
  return { vault, vaultPath, gitDir };
}

describe('Bewerbungen', () => {
  it('verstehen deutsche und englische Status', () => {
    expect(['gemerkt', 'Beworben', 'Gespräch', 'angebot', 'Absage', 'applied', 'new'].map(jobStatus)).toEqual([
      'saved',
      'applied',
      'interview',
      'offer',
      'rejected',
      'applied',
      'saved',
    ]);
    expect(jobStatus('vielleicht')).toBeNull();
    expect(jobFileName({ role: 'Werkstudent Data/BI', company: 'Beispiel AG' })).toBe('Werkstudent Data BI – Beispiel AG.md');
  });

  it('merkt einen Treffer im Ordner der vorhandenen Bewerbungen und setzt den Status', async () => {
    const { vault, vaultPath, gitDir } = await setup({
      'karriere/bewerbungen/Alt.md': '---\ntyp: bewerbung\ncompany: Alt GmbH\nrole: Praktikum\nstatus: beworben\nurl: https://example.com/alt\n---\n# Alt\n',
    });
    expect(vault.jobs()[0]).toMatchObject({ company: 'Alt GmbH', status: 'applied', issues: [] });

    const res = await vault.saveJob({
      role: 'Werkstudent Data Analytics',
      company: 'Beispiel AG',
      url: 'https://example.com/jobs/42',
      score: 8,
      location: 'Wien',
      reason: 'Passt gut zu Python und SQL.',
      skillsMatch: ['Python', 'SQL'],
      skillsMissing: ['Power BI'],
    });
    expect(res).toMatchObject({ created: true, path: 'karriere/bewerbungen/Werkstudent Data Analytics – Beispiel AG.md' });
    const note = readFileSync(join(vaultPath, res.path), 'utf8');
    expect(note).toMatch(/^---\ntyp: bewerbung\ncompany: Beispiel AG\nrole: Werkstudent Data Analytics\nstatus: gemerkt\nurl: "https:\/\/example\.com\/jobs\/42"\nscore: 8\nort: Wien\nquelle: jobfinder\n/);
    expect(note).toContain('## Fehlt noch\n\n- Power BI');
    expect(vault.jobs().find((j) => j.path === res.path)).toMatchObject({ status: 'saved', score: 8, issues: [] });

    // Gleiche Adresse noch einmal: keine zweite Notiz
    expect(await vault.saveJob({ role: 'x y', company: 'Beispiel AG', url: 'https://example.com/jobs/42' })).toMatchObject({ created: false });

    await vault.setJobStatus(res.path, 'interview');
    expect(readFileSync(join(vaultPath, res.path), 'utf8')).toContain('status: gespräch');
    expect(vault.jobs().find((j) => j.path === res.path)?.status).toBe('interview');
    const log = execFileSync('git', [`--git-dir=${gitDir}`, 'log', '--format=%s'], { encoding: 'utf8' }).trim().split('\n');
    expect(log[0]).toMatch(/^cortex: Frontmatter: status=gespräch/);
    expect(log).toContain('cortex: Bewerbung gemerkt: Werkstudent Data Analytics – Beispiel AG');
  });

  it('legt ohne vorhandene Bewerbungen einen eigenen Ordner an', async () => {
    const { vault } = await setup({ 'a.md': '# A\n' });
    const res = await vault.saveJob({ role: 'Junior Controlling', company: 'Platzhalter KG', url: 'https://example.com/c' });
    expect(res.path).toBe('projekte/karriere/bewerbungen/Junior Controlling – Platzhalter KG.md');
    await expect(vault.saveJob({ role: 'x', company: 'y', url: 'keine-adresse' })).rejects.toThrow();
  });
});
