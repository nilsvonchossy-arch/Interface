import { describe, expect, it } from 'vitest';
import { createIgnoreMatcher, extractLinks, linkKey, noteIssues, parseNote, parseTaskLine } from '../src';

describe('parseNote', () => {
  it('liest Frontmatter, Typ und Titel', () => {
    const note = parseNote(
      'Projekte/Cortex.md',
      ['---', 'type: Project', 'title: Cortex', 'status: active', 'due: 2026-12-20', '---', '# Überschrift', 'Text'].join('\n'),
    );
    expect(note.type).toBe('project');
    expect(note.title).toBe('Cortex');
    // YAML-Datum wird zu einem JSON-tauglichen Text
    expect(note.frontmatter.due).toBe('2026-12-20');
    expect(note.body.startsWith('# Überschrift')).toBe(true);
  });

  it('nimmt ohne Frontmatter-Titel die erste Überschrift, sonst den Dateinamen', () => {
    expect(parseNote('a/Notiz.md', '# Große Idee\nText').title).toBe('Große Idee');
    expect(parseNote('a/Notiz.md', 'nur Text').title).toBe('Notiz');
    expect(parseNote('a/Notiz.md', '## Unterpunkt\nText').title).toBe('Notiz');
  });

  it('benennt Agentenberichte ohne Titel nach Agent und Datei', () => {
    const note = parseNote('Agenten/jobfinder/2026-11-04.md', '---\ntype: agent-report\nagent: jobfinder\n---\nText');
    expect(note.title).toBe('Jobfinder · 2026-11-04');
  });

  it('meldet kaputtes YAML, statt die Notiz zu verwerfen', () => {
    const note = parseNote('x.md', '---\ntitle: [kaputt\n---\nInhalt bleibt');
    expect(note.frontmatterError).toBeTruthy();
    expect(note.body).toBe('Inhalt bleibt');
    expect(noteIssues(note)[0]).toMatch(/kein gültiges YAML/);
  });

  it('behandelt eine einzelne Trennlinie am Anfang nicht als Frontmatter', () => {
    const note = parseNote('x.md', '---\nkein Frontmatter, nur eine Linie');
    expect(note.frontmatter).toEqual({});
    expect(note.body).toContain('kein Frontmatter');
  });

  it('sammelt Tags aus Frontmatter und Text, ohne Code und reine Zahlen', () => {
    const note = parseNote(
      'x.md',
      [
        '---',
        'tags: [uni, "#Lernen"]',
        '---',
        'Heute #fokus und #uni/statistik, aber #2026 ist kein Tag.',
        'Inline `#code` zählt nicht, ebenso keine Überschrift:',
        '# Titel',
        '```',
        '#auch-nicht',
        '```',
      ].join('\n'),
    );
    expect(note.tags).toEqual(['uni', 'Lernen', 'fokus', 'uni/statistik']);
  });

  it('findet Links in Text und Frontmatter', () => {
    const note = parseNote(
      'Ziele/Ziel.md',
      [
        '---',
        'projects: ["[[Cortex]]", "[[Projekte/Lagebild|Lagebild]]"]',
        '---',
        'Siehe [[Deep Work#Regeln|Regeln]] und ![[Bild.png]].',
      ].join('\n'),
    );
    expect(note.links.map((l) => [l.target, l.source])).toEqual([
      ['Cortex', 'frontmatter'],
      ['Projekte/Lagebild', 'frontmatter'],
      ['Deep Work', 'body'],
      ['Bild.png', 'body'],
    ]);
    expect(note.links[2]).toMatchObject({ heading: 'Regeln', alias: 'Regeln', embed: false });
    expect(note.links[3]?.embed).toBe(true);
  });

  it('zählt Aufgaben mit Zeilennummer der Datei', () => {
    const note = parseNote(
      'x.md',
      ['---', 'type: note', '---', 'Text', '- [ ] Erste 📅 2026-11-12', '- [x] Zweite ✅ 2026-11-01'].join('\n'),
    );
    expect(note.tasks.map((t) => [t.line, t.status])).toEqual([
      [5, 'open'],
      [6, 'done'],
    ]);
  });

  it('ignoriert Aufgaben in Code-Blöcken', () => {
    const note = parseNote('x.md', ['```md', '- [ ] Beispiel', '```', '- [ ] Echt'].join('\n'));
    expect(note.tasks.map((t) => t.text)).toEqual(['Echt']);
  });
});

describe('parseTaskLine', () => {
  it('liest das Beispiel aus dem Bauplan', () => {
    const task = parseTaskLine('- [ ] Präsentation vorbereiten 📅 2026-11-12 ⏫ #uni', 3);
    expect(task).toMatchObject({
      line: 3,
      status: 'open',
      text: 'Präsentation vorbereiten',
      due: '2026-11-12',
      priority: 'high',
      tags: ['uni'],
    });
  });

  it('liest alle Datumsfelder, Wiederholung und Status', () => {
    const task = parseTaskLine('  * [x] Wäsche 🔁 every week ⏳ 2026-11-05 🛫 2026-11-04 ➕ 2026-11-01 ✅ 2026-11-05 🔽', 1);
    expect(task).toMatchObject({
      status: 'done',
      text: 'Wäsche',
      recurrence: 'every week',
      scheduled: '2026-11-05',
      start: '2026-11-04',
      created: '2026-11-01',
      doneDate: '2026-11-05',
      priority: 'low',
    });
    expect(parseTaskLine('- [-] Abgesagt', 1)?.status).toBe('cancelled');
    expect(parseTaskLine('- [/] Läuft', 1)?.status).toBe('in-progress');
  });

  it('versteht das Dataview-Format', () => {
    const task = parseTaskLine('- [ ] Abgabe [due:: 2026-11-20] [priority:: highest]', 1);
    expect(task).toMatchObject({ text: 'Abgabe', due: '2026-11-20', priority: 'highest' });
  });

  it('erkennt keine normalen Listen oder leeren Aufgaben', () => {
    expect(parseTaskLine('- normale Liste', 1)).toBeNull();
    expect(parseTaskLine('- [ ]', 1)).toBeNull();
    expect(parseTaskLine('[ ] ohne Aufzählungszeichen', 1)).toBeNull();
  });
});

describe('extractLinks', () => {
  it('nimmt lokale Markdown-Links, aber keine Webadressen oder Bilder', () => {
    const links = extractLinks(
      '[A](Ordner/Notiz%20A.md) [B](https://example.com) [C](bild.png) [D](#anker) [E](./Andere.md#Teil)',
    );
    expect(links.map((l) => [l.target, l.heading])).toEqual([
      ['Ordner/Notiz A', undefined],
      ['Andere', 'Teil'],
    ]);
  });

  it('bildet einen Schlüssel aus dem Dateinamen', () => {
    expect(linkKey('Projekte/Cortex.md')).toBe('cortex');
    expect(linkKey('Deep Work')).toBe('deep work');
  });
});

describe('noteIssues', () => {
  it('meldet fehlende und ungültige Pflichtfelder', () => {
    const note = parseNote('Projekte/X.md', '---\ntype: project\nstatus: irgendwann\nrepo: kein-repo\n---\n');
    const issues = noteIssues(note);
    expect(issues.some((i) => i.startsWith('status ungültig') && i.includes('idea, active, paused, done'))).toBe(true);
    // repo ist optional, wird aber geprüft, wenn es da ist
    expect(issues.some((i) => i.startsWith('repo ungültig'))).toBe(true);
    // Titel kommt aus dem Dateinamen und gilt als vorhanden
    expect(issues.some((i) => i.startsWith('title'))).toBe(false);
  });

  it('verlangt bei Projekten nur Titel und Status, auch deutsch (M2)', () => {
    expect(noteIssues(parseNote('p.md', '---\ntyp: projekt\nstatus: aktiv\n---\n# P'))).toEqual([]);
    expect(noteIssues(parseNote('p.md', '---\ntyp: projekt\n---\n# P'))).toEqual(['status fehlt']);
  });

  it('ist zufrieden mit einem vollständigen Ziel', () => {
    const note = parseNote('Ziele/Z.md', '---\ntype: goal\nhorizon: quarter\nprogress: 40\nprojects: ["[[Cortex]]"]\n---\n');
    expect(noteIssues(note)).toEqual([]);
  });

  it('verlangt bei note-Notizen Tags und Links', () => {
    expect(noteIssues(parseNote('n.md', '---\ntype: note\n---\nText'))).toEqual(['keine Tags', 'keine Links (verwaiste Notiz)']);
    expect(noteIssues(parseNote('n.md', '---\ntype: note\n---\n#idee siehe [[Andere]]'))).toEqual([]);
  });

  it('lässt Notizen ohne oder mit eigenem Typ in Ruhe', () => {
    expect(noteIssues(parseNote('n.md', 'Text'))).toEqual([]);
    expect(noteIssues(parseNote('n.md', '---\ntype: rezept\n---\nText'))).toEqual([]);
  });
});

describe('createIgnoreMatcher', () => {
  it('ignoriert versteckte Ordner immer und den Rest nach .cortexignore', () => {
    const ignored = createIgnoreMatcher('Privat/\n*.secret.md\n');
    expect(ignored('.obsidian/app.json')).toBe(true);
    expect(ignored('.trash/alt.md')).toBe(true);
    expect(ignored('Privat', true)).toBe(true);
    expect(ignored('Privat/Tagebuch.md')).toBe(true);
    expect(ignored('Wissen/plan.secret.md')).toBe(true);
    expect(ignored('Wissen/Werte.md')).toBe(false);
    expect(ignored('')).toBe(false);
  });
});
