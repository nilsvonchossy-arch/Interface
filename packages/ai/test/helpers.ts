// Testvault im Temp-Ordner mit erfundenen Daten.

import { createVault, type Vault } from '@cortex/vault';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { openChatStore, type ChatStore } from '../src';

export const REGISTER =
  '---\ntyp: aufgabenregister\n---\n# Aufgaben\n\n| ID | Handlung | Bereich | Status | Frist |\n|---|---|---|---|---|\n' +
  '| A0001 | Quiz Statistik bearbeiten | Studium | offen | 06.11.2026 |\n' +
  '| A0002 | Gartenbericht schreiben | Garten; P0002 | in_arbeit | 20.12.2026 |\n';

const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Test//DE',
  'BEGIN:VEVENT',
  'UID:lern-1',
  'DTSTAMP:20261101T000000Z',
  'DTSTART:20261106T090000Z',
  'DTEND:20261106T110000Z',
  'SUMMARY:Lernblock Statistik',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

export const FILES: Record<string, string> = {
  'planung/aufgaben.md': REGISTER,
  '00_inbox/README.md': '# Schnelle Eingänge\n',
  'projekte/Garten.md': '---\ntyp: projekt\nid: P0002\nstatus: aktiv\n---\n# Garten\n\nBeete planen.\n',
  'wiki/Statistik.md': '---\ntyp: kurs\nsemester: WS 2026/27\n---\n# Statistik\n\nRegression und Quiz.\n',
  'me/privat/geheim.md': '# Geheim\n\nStatistik Geheimnis.\n',
  '.cortexignore': 'me/privat/\n',
  'outputs/kalender/2026-11-01/kalender.ics': ICS,
};

export interface TestEnv {
  vault: Vault;
  vaultPath: string;
  store: ChatStore;
  root: string;
  cleanup: () => Promise<void>;
}

export async function setup(files: Record<string, string> = FILES): Promise<TestEnv> {
  const root = mkdtempSync(join(tmpdir(), 'cortex-ai-'));
  const vaultPath = join(root, 'vault');
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(vaultPath, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  const vault = createVault({
    vaultPath,
    dbPath: join(root, 'index.db'),
    watch: false,
    historyDir: join(root, 'history.git'),
    timeZone: 'Europe/Vienna',
  });
  await vault.ready;
  const store = openChatStore(join(root, 'chat.db'));
  return {
    vault,
    vaultPath,
    store,
    root,
    cleanup: async () => {
      store.close();
      await vault.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}
