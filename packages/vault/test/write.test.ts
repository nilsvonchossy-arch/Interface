// writeNote() und Abhaken: atomar, mit Konfliktschutz und Git-Commit außerhalb des Vaults.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createVault, sha256, type Vault } from '../src';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

const REGISTER =
  '---\ntyp: aufgabenregister\n---\n# Aufgaben\n\n| ID | Handlung | Bereich | Status | Frist |\n|---|---|---|---|---|\n| A0001 | Quiz bearbeiten | Statistik | offen | 25.10.2026 |\n| A0002 | Bericht | Garten; P0002 | in_arbeit | — |\n';

async function setup(files: Record<string, string>): Promise<{ vault: Vault; vaultPath: string; gitDir: string }> {
  const root = mkdtempSync(join(tmpdir(), 'cortex-write-'));
  const vaultPath = join(root, 'vault');
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(vaultPath, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  const gitDir = join(root, 'history.git');
  const vault = createVault({ vaultPath, dbPath: join(root, 'index.db'), watch: false, historyDir: gitDir });
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  cleanups.push(() => vault.close());
  await vault.ready;
  return { vault, vaultPath, gitDir };
}

const gitLog = (gitDir: string) =>
  execFileSync('git', [`--git-dir=${gitDir}`, 'log', '--format=%s'], { encoding: 'utf8' })
    .trim()
    .split('\n');

describe('updateTask', () => {
  it('hakt eine Tabellen-Aufgabe ab und committet vorher und nachher', async () => {
    const { vault, vaultPath, gitDir } = await setup({ 'planung/aufgaben.md': REGISTER });
    const task = vault.tasks().find((t) => t.id === 'A0001')!;
    const res = await vault.updateTask({ path: task.path, line: task.line, expected: task.raw, done: true });

    const content = readFileSync(join(vaultPath, 'planung/aufgaben.md'), 'utf8');
    expect(content).toContain('| A0001 | Quiz bearbeiten | Statistik | erledigt | 25.10.2026 |');
    expect(content).toContain('| A0002 | Bericht | Garten; P0002 | in_arbeit | — |');
    expect(res.task?.status).toBe('done');
    expect(res.previousStatusText).toBe('offen');
    expect(gitLog(gitDir)).toEqual([
      'cortex: Aufgabe erledigt: A0001 Quiz bearbeiten',
      'cortex: Stand vor Änderung (planung/aufgaben.md)',
    ]);
    // Index ist sofort aktuell, ohne Watcher
    expect(vault.tasks().some((t) => t.id === 'A0001')).toBe(false);
    // Im Vault entsteht weder .git noch eine Temp-Datei
    expect(readdirSync(vaultPath)).toEqual(['planung']);
    expect(readdirSync(join(vaultPath, 'planung'))).toEqual(['aufgaben.md']);
  });

  it('stellt den vorherigen Status wieder her', async () => {
    const { vault, vaultPath } = await setup({ 'planung/aufgaben.md': REGISTER });
    const task = vault.tasks().find((t) => t.id === 'A0002')!;
    const done = await vault.updateTask({ path: task.path, line: task.line, expected: task.raw, done: true });
    await vault.updateTask({ path: task.path, line: task.line, expected: done.task!.raw, done: false, statusText: 'in_arbeit' });
    expect(readFileSync(join(vaultPath, 'planung/aufgaben.md'), 'utf8')).toBe(REGISTER);
  });

  it('bricht ab, wenn die Zeile inzwischen anders aussieht', async () => {
    const { vault, vaultPath, gitDir } = await setup({ 'planung/aufgaben.md': REGISTER });
    const task = vault.tasks().find((t) => t.id === 'A0001')!;
    writeFileSync(join(vaultPath, 'planung/aufgaben.md'), REGISTER.replace('Quiz bearbeiten', 'Quiz am iPad geändert'));
    await expect(vault.updateTask({ path: task.path, line: task.line, expected: task.raw, done: true })).rejects.toMatchObject({
      code: 'conflict',
    });
    expect(readFileSync(join(vaultPath, 'planung/aufgaben.md'), 'utf8')).toContain('Quiz am iPad geändert');
    expect(existsSync(gitDir)).toBe(false);
  });

  it('hakt Checkboxen ab und behält Windows-Zeilenenden', async () => {
    const note = '# Liste\r\n- [ ] Brot 📅 2026-11-06\r\n- [ ] Milch\r\n';
    const { vault, vaultPath } = await setup({ 'Inbox/Liste.md': note });
    const brot = vault.tasks().find((t) => t.text === 'Brot')!;
    await vault.updateTask({ path: brot.path, line: brot.line, expected: brot.raw, done: true });
    const content = readFileSync(join(vaultPath, 'Inbox/Liste.md'), 'utf8');
    expect(content).toMatch(/^# Liste\r\n- \[x\] Brot 📅 2026-11-06 ✅ \d{4}-\d{2}-\d{2}\r\n- \[ \] Milch\r\n$/u);
  });
});

describe('writeNote', () => {
  it('legt Notizen an und verweigert Pfade außerhalb oder in versteckten Ordnern', async () => {
    const { vault, vaultPath } = await setup({ 'a.md': '# A' });
    await vault.writeNote({ path: 'Inbox/Neu.md', content: '# Neu\n', expected: null, action: 'Notiz angelegt' });
    expect(readFileSync(join(vaultPath, 'Inbox/Neu.md'), 'utf8')).toBe('# Neu\n');
    expect(vault.get('Inbox/Neu.md')?.title).toBe('Neu');

    for (const path of ['../raus.md', '.obsidian/x.md', 'C:/x.md', 'a\\b.md', 'bild.png']) {
      await expect(vault.writeNote({ path, content: 'x', expected: null, action: 'x' })).rejects.toMatchObject({
        code: 'invalid_path',
      });
    }
    await expect(vault.writeNote({ path: 'a.md', content: '# A2', expected: null, action: 'x' })).rejects.toMatchObject({
      code: 'conflict',
    });
  });

  it('lehnt kaputtes Frontmatter und neue Lücken bei Pflichtfeldern ab', async () => {
    const project = '---\ntyp: projekt\nstatus: aktiv\n---\n# P';
    const { vault } = await setup({ 'p.md': project });
    const expected = sha256(project);
    await expect(vault.writeNote({ path: 'p.md', content: '---\na: [\n---\n', expected, action: 'x' })).rejects.toMatchObject({
      code: 'invalid_content',
    });
    await expect(
      vault.writeNote({ path: 'p.md', content: '---\ntyp: projekt\n---\n# P', expected, action: 'x' }),
    ).rejects.toMatchObject({ code: 'invalid_content' });
  });

  it('verweigert die Historie im Vault', () => {
    const root = mkdtempSync(join(tmpdir(), 'cortex-write-'));
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    expect(() =>
      createVault({ vaultPath: root, dbPath: join(tmpdir(), 'x.db'), watch: false, historyDir: join(root, '.git') }),
    ).toThrow(/nicht im Vault/);
  });
});

describe('updateFrontmatter', () => {
  it('setzt Felder mit Commit; ein Typwechsel darf neue Pflichtfelder offen lassen', async () => {
    const note = '---\ntyp: thema\naktualisiert: 2026-10-19\n---\n# Global Business\n';
    const { vault, vaultPath, gitDir } = await setup({ 'kurse/GB.md': note });
    await vault.updateFrontmatter({ path: 'kurse/GB.md', set: { typ: 'kurs', semester: 'WS 2026/27' } });
    expect(readFileSync(join(vaultPath, 'kurse/GB.md'), 'utf8')).toBe(
      '---\ntyp: kurs\naktualisiert: 2026-10-19\nsemester: WS 2026/27\n---\n# Global Business\n',
    );
    const gb = vault.get('kurse/GB.md');
    expect(gb?.type).toBe('course');
    expect(gb?.issues).toEqual(expect.arrayContaining(['ects fehlt']));
    expect(gitLog(gitDir)[0]).toBe('cortex: Frontmatter: typ=kurs, semester=WS 2026/27');
  });

  it('verweigert neue Lücken ohne Typwechsel und veraltete Stände', async () => {
    const note = '---\ntyp: projekt\nstatus: aktiv\n---\n# P\n';
    const { vault } = await setup({ 'p.md': note });
    await expect(vault.updateFrontmatter({ path: 'p.md', set: { status: '' } })).rejects.toMatchObject({
      code: 'invalid_content',
    });
    await expect(
      vault.updateFrontmatter({ path: 'p.md', set: { status: 'pausiert' }, expected: sha256('alt') }),
    ).rejects.toMatchObject({
      code: 'conflict',
    });
  });
});

describe('createTask', () => {
  it('hängt eine Zeile mit der nächsten ID an die Tabelle an, mit Commit', async () => {
    const { vault, vaultPath, gitDir } = await setup({ 'planung/aufgaben.md': REGISTER });
    expect(vault.taskRegisterPath()).toBe('planung/aufgaben.md');
    const res = await vault.createTask({
      path: 'planung/aufgaben.md',
      text: 'Milch | Brot kaufen',
      area: 'Alltag',
      dueText: '07.11.2026',
    });
    expect(res.id).toBe('A0003');
    const content = readFileSync(join(vaultPath, 'planung/aufgaben.md'), 'utf8');
    expect(content).toContain(
      '| A0002 | Bericht | Garten; P0002 | in_arbeit | — |\n| A0003 | Milch \\| Brot kaufen | Alltag | offen | 07.11.2026 |\n',
    );
    expect(vault.tasks().find((t) => t.id === 'A0003')).toMatchObject({ text: 'Milch | Brot kaufen', due: '2026-11-07' });
    expect(gitLog(gitDir)[0]).toBe('cortex: Aufgabe angelegt: A0003 Milch | Brot kaufen');
  });
});
