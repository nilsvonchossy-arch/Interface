// Phase 2: eigene Typwerte, Aufgabentabellen, Ziele-Datei, Sichten. Alle Daten frei erfunden.

import { describe, expect, it } from 'vitest';
import {
  buildCourses,
  buildProjects,
  courseDates,
  dateLabel,
  dueFromCell,
  firstDate,
  noteIssues,
  parseGoals,
  parseNote,
  projectStatus,
  replaceCell,
  resolveType,
  setFrontmatter,
  splitRow,
  taskStatusFromText,
  toggledLine,
  yamlScalar,
  type TaskRow,
} from '../src';

const REGISTER = [
  '---',
  'typ: aufgabenregister',
  '---',
  '# Aufgaben',
  '',
  '| ID | Handlung | Bereich | Status | Frist und Herkunft | Wartet auf |',
  '|---|---|---|---|---|---|',
  '| A0001 | Quiz 1 bearbeiten | Statistik | offen | 22.–25.10.2026; laut Kursseite | — |',
  '| A0002 | Bericht schreiben | Garten; P0002 | in_arbeit (Entwurf) | 2026-11-25 | Feedback |',
  '| A0003 | Fahrrad reparieren | Alltag | erledigt | — | — |',
  '',
  '| A0004 | Nach der Leerzeile | Garten / P0002 | offen | Vor Termin; voraussichtlich 04.11.2026, 13:00 | — |',
  '',
  '```',
  '| ID | Handlung | Status |',
  '|---|---|---|',
  '| A9999 | Im Code-Block | offen |',
  '```',
].join('\n');

describe('resolveType (M1)', () => {
  it('übersetzt typ: und behält den ursprünglichen Wert', () => {
    expect(resolveType({ typ: 'projekt' })).toEqual({ type: 'project', kind: 'projekt' });
    expect(resolveType({ typ: 'tag' })).toEqual({ type: 'daily', kind: 'tag' });
    expect(resolveType({ type: 'kursuebersicht' })).toEqual({ type: 'course', kind: 'kursuebersicht' });
    expect(resolveType({ typ: 'quelle' })).toEqual({ type: 'note', kind: 'quelle' });
    expect(resolveType({ type: 'project', typ: 'idee' })).toEqual({ type: 'project', kind: null });
    expect(resolveType({})).toEqual({ type: null, kind: null });
  });

  it('nimmt bereich als Tags', () => {
    const note = parseNote('n.md', '---\ntyp: thema\nbereich: [Studium, Global Business]\n---\nText #lernen');
    expect(note.tags).toEqual(['Studium', 'Global_Business', 'lernen']);
    expect(note.type).toBe('note');
    expect(note.kind).toBe('thema');
  });
});

describe('Status-Übersetzung', () => {
  it('bildet Projekt-Status auf das Board ab', () => {
    expect(projectStatus('aktiv')).toBe('active');
    expect(projectStatus('geplant')).toBe('idea');
    expect(projectStatus('Entwurf')).toBe('idea');
    expect(projectStatus('abgeschlossen')).toBe('done');
    expect(projectStatus('done')).toBe('done');
    expect(projectStatus('irgendwas')).toBeNull();
  });

  it('liest Status-Zellen', () => {
    expect(taskStatusFromText('offen')).toBe('open');
    expect(taskStatusFromText('in_arbeit (KI-Entwurf)')).toBe('in-progress');
    expect(taskStatusFromText('erledigt')).toBe('done');
    expect(taskStatusFromText('verworfen')).toBe('cancelled');
  });
});

describe('Aufgabentabellen (M5)', () => {
  const note = parseNote('planung/aufgaben.md', REGISTER);
  const tasks = note.tasks.filter((t) => t.source === 'table');

  it('findet Zeilen mit ID, Status, Frist und Projekt', () => {
    expect(tasks.map((t) => t.id)).toEqual(['A0001', 'A0002', 'A0003', 'A0004']);
    const [a1, a2, a3, a4] = tasks;
    expect(a1).toMatchObject({ text: 'Quiz 1 bearbeiten', status: 'open', due: '2026-10-25', line: 8, area: 'Statistik' });
    expect(a2).toMatchObject({ status: 'in-progress', due: '2026-11-25', projects: ['P0002'], waitingFor: 'Feedback' });
    expect(a3?.status).toBe('done');
    expect(a3?.due).toBeUndefined();
    // Zeile nach der Leerzeile gehört noch zur Tabelle
    expect(a4).toMatchObject({ due: '2026-11-04', projects: ['P0002'], line: 12 });
  });

  it('übergeht Tabellen in Code-Blöcken', () => {
    expect(tasks.some((t) => t.id === 'A9999')).toBe(false);
  });

  it('zählt Tabellen-Aufgaben wie Checkboxen', () => {
    expect(note.tasks.filter((t) => t.status === 'open' || t.status === 'in-progress')).toHaveLength(3);
  });

  it('liest deutsche und ISO-Daten', () => {
    expect(firstDate('bis 5.11.2026')).toBe('2026-11-05');
    expect(firstDate('2026-02-30 und 01.03.2026')).toBe('2026-03-01');
    expect(firstDate('keine Frist')).toBeUndefined();
  });

  it('nimmt Herkunftsdaten nicht als Frist', () => {
    expect(dueFromCell('Keine feste Frist; Nutzerauftrag 20.10.2026')).toBeUndefined();
    expect(dueFromCell('Später, ohne festes Datum; Nutzerauftrag vom 18.10.2026')).toBeUndefined();
    expect(dueFromCell('Irgendwann; Auftrag vom 18.10.2026')).toBeUndefined();
    expect(dueFromCell('18.11.2026; Nutzerbestätigung 19.10.2026')).toBe('2026-11-18');
    expect(dueFromCell('Vor EH2; voraussichtlich21.10.2026,13:00')).toBe('2026-10-21');
  });

  it('ersetzt nur die Status-Zelle', () => {
    const line = '| A0001 | Quiz 1 bearbeiten | Statistik | offen | 22.–25.10.2026 | — |';
    expect(replaceCell(line, 3, 'erledigt')).toBe('| A0001 | Quiz 1 bearbeiten | Statistik | erledigt | 22.–25.10.2026 | — |');
    expect(splitRow('| a \\| b | c |')).toEqual(['a \\| b', 'c']);
  });
});

describe('toggledLine', () => {
  it('hakt Checkboxen ab und setzt das Erledigt-Datum nur bei Tasks-Zeilen', () => {
    expect(toggledLine('- [ ] Brot kaufen', {}, true, '2026-11-05')).toBe('- [x] Brot kaufen');
    expect(toggledLine('  - [ ] Abgabe 📅 2026-11-10', {}, true, '2026-11-05')).toBe(
      '  - [x] Abgabe 📅 2026-11-10 ✅ 2026-11-05',
    );
    expect(toggledLine('- [x] Abgabe 📅 2026-11-10 ✅ 2026-11-05', {}, false, '2026-11-06')).toBe('- [ ] Abgabe 📅 2026-11-10');
  });

  it('setzt in Tabellen den Status', () => {
    const line = '| A0002 | Bericht | Garten | in_arbeit (Entwurf) | — |';
    expect(toggledLine(line, { source: 'table', statusCol: 3 }, true, '2026-11-05')).toBe(
      '| A0002 | Bericht | Garten | erledigt | — |',
    );
    expect(toggledLine(line, { source: 'table', statusCol: 3 }, false, '2026-11-05', 'in_arbeit (Entwurf)')).toBe(line);
  });
});

describe('Ziele-Datei (M3)', () => {
  it('ignoriert leere Vorlagen', () => {
    const empty =
      '# Ziele\n\n## Vision (10 Jahre)\n-\n\n## Dieses Quartal\n| Ziel | Messbar woran | Deadline |\n|---|---|---|\n| | | |\n\n## Bereiche\nStudium · Sport';
    const g = parseGoals('me/ziele.md', empty);
    expect(g.filled).toBe(0);
    expect(g.sections.map((s) => s.horizon)).toEqual(['vision', 'quarter']);
  });

  it('nimmt Fließtext unter einer Ziel-Überschrift', () => {
    const g = parseGoals(
      'me/ziele.md',
      '## Dieses Jahr\n-\n\n## Bestätigtes Laufziel – 01.10.2026\n\nEinmal **10 km** laufen, siehe [[planung/Laufplan]].\n\nZweiter Absatz.\n\n## Bereiche\nSport · Lernen',
    );
    expect(g.filled).toBe(1);
    expect(g.sections.find((s) => s.horizon === null)?.items).toEqual([{ text: 'Einmal 10 km laufen, siehe Laufplan.' }]);
  });

  it('liest Listen und Tabellen', () => {
    const body =
      '## Dieses Jahr\n- Halbmarathon unter 2 Stunden\n- [ ] Englisch C1\n\n## Dieses Quartal\n| Ziel | Messbar woran | Deadline |\n|---|---|---|\n| Praktikum finden | Zusage | 2026-12-31 |';
    const g = parseGoals('me/ziele.md', body);
    expect(g.filled).toBe(3);
    expect(g.sections[0]?.items.map((i) => i.text)).toEqual(['Halbmarathon unter 2 Stunden', 'Englisch C1']);
    expect(g.sections[1]?.items[0]).toEqual({
      text: 'Praktikum finden',
      details: { 'Messbar woran': 'Zusage', Deadline: '2026-12-31' },
    });
  });
});

describe('Sichten', () => {
  const row = (t: Partial<TaskRow> & Pick<TaskRow, 'path' | 'text' | 'line'>): TaskRow => ({
    marker: '',
    status: 'open',
    raw: '',
    tags: [],
    noteTitle: '',
    ...t,
  });
  const summary = { folder: '', tags: [], mtime: 0, words: 0, openTasks: 0, totalTasks: 0, links: 0, issues: [] };

  it('verbindet Projekte über die ID mit Aufgaben aus der Tabelle', () => {
    const tasks = [
      row({ path: 'planung/aufgaben.md', text: 'Später', line: 9, due: '2026-12-01', projects: ['P0002'] }),
      row({ path: 'planung/aufgaben.md', text: 'Zuerst', line: 8, due: '2026-11-10', projects: ['P0002'] }),
      row({ path: 'planung/aufgaben.md', text: 'Fertig', line: 10, status: 'done', projects: ['P0002'] }),
      row({ path: 'projekte/garten.md', text: 'In der Notiz', line: 5 }),
      row({ path: 'planung/aufgaben.md', text: 'Anderes Projekt', line: 11, projects: ['P0009'] }),
    ];
    const [p] = buildProjects(
      [
        {
          ...summary,
          path: 'projekte/garten.md',
          title: 'Garten',
          type: 'project',
          kind: 'projekt',
          frontmatter: { id: 'P0002', status: 'aktiv' },
        },
      ],
      tasks,
    );
    expect(p).toMatchObject({ status: 'active', id: 'P0002', openTasks: 3, doneTasks: 1, due: '2026-11-10' });
    expect(p?.next?.text).toBe('Zuerst');
    // ID notfalls vom Titelanfang
    const [q] = buildProjects(
      [
        {
          ...summary,
          path: 'p.md',
          title: 'P0009 – Anderes',
          type: 'project',
          kind: 'projekt',
          frontmatter: { status: 'geplant' },
        },
      ],
      tasks,
    );
    expect(q).toMatchObject({ id: 'P0009', status: 'idea', openTasks: 1 });
  });

  it('nimmt datum: und Dateinamen als Datum, Kurstermine als deadlines', () => {
    expect(noteIssues(parseNote('planung/tage/2026-10-24.md', '---\ntyp: tag\n---\nText'))).toEqual(['top3 fehlt']);
    expect(noteIssues(parseNote('tag.md', '---\ntyp: tag\ndatum: 2026-10-24\ntop3: [a]\n---\n'))).toEqual([]);
    const course = parseNote(
      'k.md',
      '---\ntype: kursuebersicht\nsemester: WS\nects: 4\ngrade: 1\nklausurdatum: 2026-11-25\n---\n',
    );
    expect(noteIssues(course)).toEqual([]);
  });

  it('liest Kurstermine aus dem Frontmatter', () => {
    expect(
      courseDates({ created: '2026-10-01', quiz_1_ende: '2026-10-25', klausurdatum: '2026-11-25', deadlines: ['2026-11-20'] }),
    ).toEqual([
      { label: 'Quiz 1 ende', date: '2026-10-25', key: 'quiz_1_ende' },
      { label: 'Abgabe', date: '2026-11-20', key: 'deadlines' },
      { label: 'Klausur', date: '2026-11-25', key: 'klausurdatum' },
    ]);
    expect(dateLabel('zwischenklausur_datum')).toBe('Zwischenklausur');
    const [c] = buildCourses(
      [
        {
          ...summary,
          path: 'k.md',
          title: 'Statistik',
          type: 'course',
          kind: null,
          frontmatter: { semester: 'WS 2026', ects: 4, lv_nummer: '1234' },
        },
      ],
      [],
    );
    expect(c).toMatchObject({ semester: 'WS 2026', ects: 4, code: '1234', grade: null });
  });
});

describe('setFrontmatter', () => {
  it('ändert nur die betroffenen Zeilen und hängt neue Felder an', () => {
    const note = '---\ntyp: thema\nbereich: [studium]\naktualisiert: 2026-10-19\n---\n# Kurs\nText';
    expect(setFrontmatter(note, { typ: 'kurs', aktualisiert: '2026-11-05', lv_nummer: '1516', semester: 'WS 2026/27' })).toBe(
      '---\ntyp: kurs\nbereich: [studium]\naktualisiert: 2026-11-05\nlv_nummer: "1516"\nsemester: WS 2026/27\n---\n# Kurs\nText',
    );
  });

  it('behält Windows-Zeilenenden und legt fehlendes Frontmatter an', () => {
    expect(setFrontmatter('# A\r\nText\r\n', { typ: 'idee' })).toBe('---\r\ntyp: idee\r\n---\r\n# A\r\nText\r\n');
  });

  it('lehnt mehrzeilige Felder ab und schützt besondere Werte', () => {
    expect(() => setFrontmatter('---\ntags:\n  - a\n---\n', { tags: 'b' })).toThrow(/mehrzeilig/);
    expect(yamlScalar('ja: nein')).toBe('"ja: nein"');
    expect(yamlScalar('true')).toBe('"true"');
    expect(yamlScalar(4)).toBe('4');
  });
});
