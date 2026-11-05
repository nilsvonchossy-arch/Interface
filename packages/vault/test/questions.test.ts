// Nachfragen: Ergebnis-Tabelle, neue Frist, Fragen aus Vault-Daten, Antworten mit Commit, „Später“.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  appendResultRow,
  createVault,
  examLabel,
  finalGrade,
  openQuestionState,
  parseAnswer,
  parseResults,
  rescheduledCell,
  rescheduledLine,
  shortTitle,
  type Vault,
} from '../src';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

describe('Ergebnis-Tabelle', () => {
  const note = '---\ntyp: kurs\n---\n# Statistik\n\nText.\n';

  it('legt den Abschnitt an und hängt Zeilen an', () => {
    const one = appendResultRow(note, { label: 'Quiz 1', date: '2026-10-25', result: '8/10' });
    expect(one).toBe(
      '---\ntyp: kurs\n---\n# Statistik\n\nText.\n\n## Ergebnisse\n\n| Prüfung | Datum | Ergebnis |\n|---|---|---|\n| Quiz 1 | 25.10.2026 | 8/10 |\n',
    );
    const two = appendResultRow(one, { label: 'Gesamtnote', result: '1,7' });
    expect(parseResults(two)).toEqual([
      { label: 'Quiz 1', date: '2026-10-25', result: '8/10' },
      { label: 'Gesamtnote', date: null, result: '1,7' },
    ]);
    expect(finalGrade(parseResults(two))).toBe('1,7');
    expect(() => appendResultRow(two, { label: 'quiz 1', result: '9' })).toThrow(/schon/);
  });

  it('nutzt eine vorhandene Tabelle mit eigener Spaltenfolge und lässt Folgeabschnitte stehen', () => {
    const own = '# K\n\n## Noten\n\n| Ergebnis | Prüfung |\n|---|---|\n| 2 | Test |\n\n## Notizen\n\nx\n';
    const next = appendResultRow(own, { label: 'Klausur', date: '2026-11-25', result: '1,3' });
    expect(next).toBe(
      '# K\n\n## Noten\n\n| Ergebnis | Prüfung |\n|---|---|\n| 2 | Test |\n| 1,3 | Klausur |\n\n## Notizen\n\nx\n',
    );
    expect(parseResults(next).map((r) => r.label)).toEqual(['Test', 'Klausur']);
  });

  it('behält Windows-Zeilenenden und maskiert „|“', () => {
    const next = appendResultRow('# K\r\n', { label: 'A|B', result: '5' });
    expect(next).toContain('\r\n## Ergebnisse\r\n');
    expect(next).toContain('| A\\|B | — | 5 |');
    expect(parseResults(next)[0]?.label).toBe('A|B');
  });
});

describe('Neue Frist', () => {
  it('ersetzt nur das Fristdatum in der Zelle', () => {
    expect(rescheduledCell('14.11.2026; Plan vom 02.11.2026', '2026-11-20')).toBe('20.11.2026; Plan vom 02.11.2026');
    expect(rescheduledCell('Nutzerauftrag vom 18.10.2026', '2026-11-20')).toBe('20.11.2026; Nutzerauftrag vom 18.10.2026');
    expect(rescheduledCell('2026-11-09', '2026-11-20')).toBe('2026-11-20');
    expect(rescheduledCell('—', '2026-11-20')).toBe('20.11.2026');
  });

  it('ändert Tabellenzeilen und Checkboxen', () => {
    const row = '| A0001 | Quiz | Uni | offen | 14.11.2026 |';
    expect(rescheduledLine(row, { source: 'table', dueCol: 4 }, '2026-11-20')).toBe(
      '| A0001 | Quiz | Uni | offen | 20.11.2026 |',
    );
    expect(rescheduledLine('- [ ] Brot 📅 2026-11-06 ⏫', { source: 'checkbox' }, '2026-11-08')).toBe(
      '- [ ] Brot 📅 2026-11-08 ⏫',
    );
    expect(rescheduledLine('- [ ] Brot [due:: 2026-11-06]', {}, '2026-11-08')).toBe('- [ ] Brot [due:: 2026-11-08]');
    expect(rescheduledLine('- [ ] Brot', {}, '2026-11-08')).toBe('- [ ] Brot 📅 2026-11-08');
  });
});

describe('Antworten prüfen', () => {
  it('prüft Zahl, Datum, Auswahl und Text', () => {
    expect(parseAnswer({ type: 'number', label: 'ECTS', min: 0.5, max: 60 }, '7,5')).toBe(7.5);
    expect(() => parseAnswer({ type: 'number', label: 'ECTS', min: 0.5, max: 60 }, '100')).toThrow();
    expect(() => parseAnswer({ type: 'number', label: 'ECTS' }, 'viele')).toThrow();
    expect(parseAnswer({ type: 'date', label: 'Frist' }, '2026-11-20')).toBe('2026-11-20');
    expect(() => parseAnswer({ type: 'date', label: 'Frist' }, '20.11.2026')).toThrow();
    expect(() => parseAnswer({ type: 'select', label: 'S', options: [{ value: 'aktiv', label: 'Aktiv' }] }, 'kaputt')).toThrow();
    expect(() => parseAnswer({ type: 'text', label: 'Note' }, '  ')).toThrow();
    expect(() => parseAnswer({ type: 'text', label: 'Note' }, '1|2')).toThrow();
  });

  it('kürzt Titel für Fragen, ohne die Projekt-ID allein stehen zu lassen', () => {
    expect(shortTitle('Statistik – LV 1 – WS 2026/27')).toBe('Statistik');
    expect(shortTitle('P0003 – AI und Cybersecurity lernen')).toBe('AI und Cybersecurity lernen');
    expect(shortTitle('Gehirn-Umbau: Laptop')).toBe('Gehirn-Umbau: Laptop');
  });

  it('kürzt Prüfungsnamen', () => {
    expect(examLabel('Quiz 1 ende')).toBe('Quiz 1');
    expect(examLabel('Assignment abgabe')).toBe('Assignment');
    expect(examLabel('Klausur')).toBe('Klausur');
  });
});

// ---------------------------------------------------------------------------------------------

const REGISTER =
  '---\ntyp: aufgabenregister\n---\n# Aufgaben\n\n| ID | Handlung | Bereich | Status | Frist und Herkunft |\n|---|---|---|---|---|\n' +
  '| A0001 | Quiz Statistik bearbeiten | Studium | offen | 03.11.2026; Plan vom 01.11.2026 |\n' +
  '| A0002 | Bericht | Garten | offen | 20.12.2026 |\n';

const COURSE =
  '---\ntyp: kurs\nsemester: WS 2026/27\nquiz_1_start: 2026-10-20\nquiz_1_ende: 2026-10-25\nklausur: 2026-11-25\n---\n# Statistik – LV 1\n';

async function setup(): Promise<{ vault: Vault; vaultPath: string; gitDir: string; root: string }> {
  const root = mkdtempSync(join(tmpdir(), 'cortex-q-'));
  const vaultPath = join(root, 'vault');
  const files: Record<string, string> = {
    'planung/aufgaben.md': REGISTER,
    'kurse/Statistik.md': COURSE,
    'projekte/Garten.md': '---\ntyp: projekt\nstatus: aktiv\naktualisiert: 2026-10-01\n---\n# Garten\n',
    'projekte/Neu.md': '---\ntyp: projekt\nstatus: aktiv\n---\n# Neu\n',
    'projekte/Ohne.md': '---\ntyp: projekt\n---\n# Ohne Status\n',
  };
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(vaultPath, rel)), { recursive: true });
    writeFileSync(join(vaultPath, rel), content);
  }
  const gitDir = join(root, 'history.git');
  const vault = createVault({
    vaultPath,
    dbPath: join(root, 'index.db'),
    watch: false,
    historyDir: gitDir,
    timeZone: 'Europe/Vienna',
  });
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  cleanups.push(() => vault.close());
  await vault.ready;
  return { vault, vaultPath, gitDir, root };
}

const gitLog = (gitDir: string) =>
  execFileSync('git', [`--git-dir=${gitDir}`, 'log', '--format=%s'], { encoding: 'utf8' }).split('\n');

describe('Nachfragen aus dem Vault', () => {
  it('fragt nach Ergebnis, überfälliger Aufgabe, stillem Projekt und fehlenden Angaben', async () => {
    const { vault } = await setup();
    const qs = vault.questions('2026-11-05');
    const byKind = (k: string) => qs.filter((q) => q.kind === k);

    // Quiz 1 ist vorbei (Start zählt nicht), die Klausur noch nicht: keine Endnote-Frage.
    expect(byKind('result').map((q) => q.title)).toEqual(['Wie lief Quiz 1?']);
    expect(byKind('result')[0]).toMatchObject({ screen: '/uni', detail: 'Statistik · So 25.10. (vor 11 Tagen)' });
    expect(byKind('grade')).toEqual([]);

    expect(byKind('overdue').map((q) => q.title)).toEqual(['Ist „Quiz Statistik bearbeiten“ erledigt?']);
    expect(byKind('overdue')[0]?.actions.map((a) => a.id)).toEqual(['done', 'reschedule']);

    // Garten seit 1.10. nicht aktualisiert; die Datei selbst ist neu, zählt also als aktuell.
    expect(byKind('stale')).toEqual([]);
    const later = vault.questions('2026-12-30');
    expect(
      later
        .filter((q) => q.kind === 'stale')
        .map((q) => q.path)
        .sort(),
    ).toEqual(['projekte/Garten.md', 'projekte/Neu.md']);

    const fields = byKind('field').map((q) => `${q.screen} ${q.title}`);
    expect(fields).toEqual(expect.arrayContaining(['/uni ECTS für Statistik?', '/projekte Status für Ohne Status?']));
    // Note wird nicht als „fehlende Angabe“ gefragt, sondern nach den Prüfungen.
    expect(fields.some((f) => /Note/.test(f))).toBe(false);

    // Nach der Klausur: Ergebnis der Klausur und Endnote
    const after = vault.questions('2026-11-26');
    expect(after.filter((q) => q.kind === 'result').map((q) => q.title)).toEqual(['Wie lief Klausur?', 'Wie lief Quiz 1?']);
    expect(after.some((q) => q.kind === 'grade')).toBe(true);
  });

  it('trägt Ergebnisse ein, dann verschwindet die Frage; die Endnote zählt als Note', async () => {
    const { vault, vaultPath, gitDir } = await setup();
    const quiz = vault.questions().find((q) => q.kind === 'result' && q.title === 'Wie lief Quiz 1?')!;
    const res = await vault.answerQuestion({ id: quiz.id, action: 'save', value: '8/10 Punkte' });
    expect(res.message).toBe('Quiz 1: 8/10 Punkte eingetragen');
    expect(readFileSync(join(vaultPath, 'kurse/Statistik.md'), 'utf8')).toContain('| Quiz 1 | 25.10.2026 | 8/10 Punkte |');
    expect(gitLog(gitDir)[0]).toBe('cortex: Ergebnis eingetragen: Quiz 1 (Statistik – LV 1) 8/10 Punkte');
    expect(vault.questions().some((q) => q.id === quiz.id)).toBe(false);
    expect(vault.courses()[0]?.results).toEqual([{ label: 'Quiz 1', date: '2026-10-25', result: '8/10 Punkte' }]);

    // Leere Antwort wird abgelehnt, ohne zu schreiben
    const ects = vault.questions().find((q) => q.id === 'field:kurse/Statistik.md:ects')!;
    await expect(vault.answerQuestion({ id: ects.id, action: 'save', value: 'sechs' })).rejects.toThrow();
    await vault.answerQuestion({ id: ects.id, action: 'save', value: '6' });
    expect(readFileSync(join(vaultPath, 'kurse/Statistik.md'), 'utf8')).toContain('ects: 6');
    expect(vault.courses()[0]?.ects).toBe(6);
  });

  it('überfällige Aufgaben: erledigt oder neue Frist, Projekte: läuft weiter', async () => {
    const { vault, vaultPath } = await setup();
    const overdue = vault.questions().find((q) => q.kind === 'overdue')!;
    await vault.answerQuestion({ id: overdue.id, action: 'reschedule', value: '2026-11-20' });
    expect(readFileSync(join(vaultPath, 'planung/aufgaben.md'), 'utf8')).toContain(
      '| A0001 | Quiz Statistik bearbeiten | Studium | offen | 20.11.2026; Plan vom 01.11.2026 |',
    );
    expect(vault.tasks().find((t) => t.id === 'A0001')?.due).toBe('2026-11-20');
    // Alte Frage gilt nicht mehr
    await expect(vault.answerQuestion({ id: overdue.id, action: 'done' })).rejects.toMatchObject({ code: 'not_found' });

    const status = vault.questions().find((q) => q.id === 'field:projekte/Ohne.md:status')!;
    await expect(vault.answerQuestion({ id: status.id, action: 'save', value: 'egal' })).rejects.toThrow();
    await vault.answerQuestion({ id: status.id, action: 'save', value: 'pausiert' });
    expect(vault.projects().find((p) => p.path === 'projekte/Ohne.md')?.status).toBe('paused');
  });

  it('„Später“ und „Nicht mehr fragen“ bleiben außerhalb des Vaults gespeichert', () => {
    const root = mkdtempSync(join(tmpdir(), 'cortex-qs-'));
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    const state = openQuestionState(join(root, 'state.db'));
    state.snooze('a', '2026-11-06');
    state.dismiss('b');
    expect([...state.hidden('2026-11-05')].sort()).toEqual(['a', 'b']);
    expect([...state.hidden('2026-11-06')]).toEqual(['b']);
    state.close();
    const again = openQuestionState(join(root, 'state.db'));
    expect([...again.hidden('2026-11-07')]).toEqual(['b']);
    again.close();
  });
});
