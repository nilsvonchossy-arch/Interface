// Kalender: ICS mit Zeitzone, ganztägigen und wiederholten Terminen; Fristen aus Aufgaben und Kursen.
// Alle Daten frei erfunden.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createVault, deadlineEvents, parseIcs, type TaskRow } from '../src';

const VTZ = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Vienna',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Test//DE',
  ...VTZ,
  'BEGIN:VEVENT',
  'UID:sommer',
  'DTSTART;TZID=Europe/Vienna:20261020T090000',
  'DTEND;TZID=Europe/Vienna:20261020T103000',
  'SUMMARY:Vorlesung Statistik',
  'LOCATION:Hörsaal 2',
  'CATEGORIES:UNI',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:winter',
  'DTSTART;TZID=Europe/Vienna:20261110T180000',
  'DTEND;TZID=Europe/Vienna:20261110T193000',
  'SUMMARY:Laufen',
  'CATEGORIES:SPORT-RUN',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:ganztag',
  'DTSTART;VALUE=DATE:20261112',
  'SUMMARY:Abgabe Hausübung',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:woche',
  'DTSTART;TZID=Europe/Vienna:20261102T070000',
  'DTEND;TZID=Europe/Vienna:20261102T080000',
  'RRULE:FREQ=WEEKLY;COUNT=10',
  'SUMMARY:Gym',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('parseIcs', () => {
  it('rechnet Wiener Zeit richtig in UTC um, auch über die Zeitumstellung', () => {
    const events = parseIcs(ICS, { from: '2026-10-01', to: '2026-12-01' });
    const summer = events.find((e) => e.id === 'sommer');
    const winter = events.find((e) => e.id === 'winter');
    expect(summer).toMatchObject({ start: '2026-10-20T07:00:00.000Z', end: '2026-10-20T08:30:00.000Z', allDay: false });
    expect(summer).toMatchObject({ location: 'Hörsaal 2', category: 'UNI', source: 'kalender' });
    expect(winter?.start).toBe('2026-11-10T17:00:00.000Z');
  });

  it('kennt ganztägige Termine (Ende exklusiv, ohne DTEND ein Tag)', () => {
    const [allDay] = parseIcs(ICS, { from: '2026-11-12', to: '2026-11-13' }).filter((e) => e.allDay);
    expect(allDay).toMatchObject({ start: '2026-11-12', end: '2026-11-13', title: 'Abgabe Hausübung' });
  });

  it('löst Wiederholungen nur im Zeitraum auf (Termine mit Uhrzeit mit einem Tag Puffer für die Zeitzone)', () => {
    const gym = parseIcs(ICS, { from: '2026-11-10', to: '2026-11-22' }).filter((e) => e.title === 'Gym');
    // 9.11. liegt im Puffer vor dem Zeitraum, 23.11. 7:00 schon dahinter (Puffer endet 23.11. 0:00 UTC)
    expect(gym.map((e) => e.start)).toEqual(['2026-11-09T06:00:00.000Z', '2026-11-16T06:00:00.000Z']);
    expect(new Set(gym.map((e) => e.id)).size).toBe(2);
  });
});

describe('deadlineEvents', () => {
  it('macht offene Aufgaben mit Datum und Kurstermine zu ganztägigen Fristen', () => {
    const task = (t: Partial<TaskRow>): TaskRow => ({
      path: 'planung/aufgaben.md',
      line: 1,
      marker: '',
      status: 'open',
      text: 'Bericht',
      raw: '',
      tags: [],
      noteTitle: 'Aufgaben',
      ...t,
    });
    const events = deadlineEvents(
      [task({ due: '2026-11-20', id: 'A0001' }), task({ due: '2026-11-21', status: 'done', line: 2 }), task({ line: 3 })],
      [
        {
          path: 'k.md',
          title: 'Statistik – LV 1 – WS',
          semester: null,
          ects: null,
          results: [],
          grade: null,
          code: null,
          openTasks: [],
          tags: [],
          issues: [],
          dates: [{ label: 'Klausur', date: '2026-12-01', key: 'klausurdatum' }],
        },
      ],
      { from: '2026-11-01', to: '2026-12-31' },
    );
    expect(events.map((e) => [e.title, e.start, e.end, e.category])).toEqual([
      ['A0001 Bericht', '2026-11-20', '2026-11-21', 'Frist'],
      ['Klausur · Statistik', '2026-12-01', '2026-12-02', 'Kurs'],
    ]);
  });
});

describe('Vault-Kalender', () => {
  const roots: string[] = [];
  afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));

  it('liest die neueste Kalenderdatei aus outputs/kalender', async () => {
    const root = mkdtempSync(join(tmpdir(), 'cortex-cal-'));
    roots.push(root);
    const write = (rel: string, content: string) => {
      mkdirSync(dirname(join(root, 'vault', rel)), { recursive: true });
      writeFileSync(join(root, 'vault', rel), content);
    };
    write('outputs/kalender/2026-10-18-03/Plan.ics', ICS.replace('Vorlesung Statistik', 'Alte Fassung'));
    write('outputs/kalender/2026-10-19-14/Plan.ics', ICS);
    write('a.md', '# A');
    const vault = createVault({ vaultPath: join(root, 'vault'), dbPath: join(root, 'i.db'), watch: false });
    await vault.ready;
    const { events, sources } = await vault.calendar({ from: '2026-10-20', to: '2026-10-21' });
    await vault.close();
    expect(events.map((e) => e.title)).toEqual(['Vorlesung Statistik']);
    expect(sources[0]).toMatchObject({ id: 'kalender', path: 'outputs/kalender/2026-10-19-14/Plan.ics', count: 1 });
  });
});
