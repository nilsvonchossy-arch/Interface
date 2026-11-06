import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createVault, toFtsQuery, type Vault, type VaultEvent } from '../src';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

function tempVault(files: Record<string, string>): { vaultPath: string; dataDir: string } {
  const root = mkdtempSync(join(tmpdir(), 'cortex-test-'));
  const vaultPath = join(root, 'vault');
  const dataDir = join(root, 'data');
  for (const [rel, content] of Object.entries(files)) write(vaultPath, rel, content);
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  return { vaultPath, dataDir };
}

function write(vaultPath: string, rel: string, content: string): void {
  const abs = join(vaultPath, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

async function open(vaultPath: string, dataDir: string, watch = false): Promise<Vault> {
  const vault = createVault({ vaultPath, dbPath: join(dataDir, 'index.db'), watch, debounceMs: 20 });
  cleanups.push(() => vault.close());
  await vault.ready;
  return vault;
}

/** Fingerabdruck des Vault-Ordners: Pfade, Größen und Änderungszeiten. */
function fingerprint(dir: string): string {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(`${p}:${statSync(p).size}:${statSync(p).mtimeMs}`);
    }
  };
  walk(dir);
  return out.sort().join('\n');
}

function waitFor(vault: Vault, predicate: (e: VaultEvent) => boolean, timeoutMs = 5000): Promise<VaultEvent> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error('Kein passendes Ereignis vom Watcher'));
    }, timeoutMs);
    const off = vault.subscribe((e) => {
      if (predicate(e)) {
        clearTimeout(timer);
        off();
        resolve(e);
      }
    });
  });
}

const FILES = {
  'Projekte/Cortex.md':
    '---\ntype: project\nstatus: active\nrepo: nilsvonchossy-arch/Interface\nnext_action: Phase 0 abschließen\ndue: 2026-11-30\n---\n# Cortex\nGehirn-Schnittstelle. Siehe [[Zettelkasten]].\n- [ ] Indexer testen 📅 2026-11-05 ⏫\n- [x] Plan lesen',
  'Ziele/Fundament.md':
    '---\ntype: goal\nhorizon: quarter\nprogress: 10\nprojects: ["[[Cortex]]"]\n---\nZiel mit Prüfungsstress.',
  'Wissen/Zettelkasten.md': '---\ntype: note\ntags: [methode]\n---\nNotizen verknüpfen, zurück zu [[Cortex]].',
  'Archiv/Cortex.md': 'Alte Notiz mit gleichem Namen.',
  'Privat/Tagebuch.md': 'Geheim.',
  '.obsidian/workspace.md': 'Interna',
  '.cortexignore': 'Privat/\n',
  'bild.png': 'kein markdown',
};

describe('Index', () => {
  it('liest alle Notizen außer ignorierten und versteckten', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir);
    expect(
      vault
        .list()
        .map((n) => n.path)
        .sort(),
    ).toEqual(['Archiv/Cortex.md', 'Projekte/Cortex.md', 'Wissen/Zettelkasten.md', 'Ziele/Fundament.md'].sort());
    const stats = vault.stats();
    expect(stats.notes).toBe(4);
    expect(stats.byType).toMatchObject({ project: 1, goal: 1, note: 1, 'ohne Typ': 1 });
    expect(stats.openTasks).toBe(1);
  });

  it('ändert den Vault nicht', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const before = fingerprint(vaultPath);
    const vault = await open(vaultPath, dataDir);
    vault.list();
    vault.search('Cortex');
    await vault.rescan();
    expect(fingerprint(vaultPath)).toBe(before);
  });

  it('weigert sich, den Index in den Vault zu legen', () => {
    const { vaultPath } = tempVault(FILES);
    expect(() => createVault({ vaultPath, dbPath: join(vaultPath, '.cortex', 'index.db'), watch: false })).toThrow(
      /nicht im Vault/,
    );
  });

  it('sucht im Volltext mit Präfix und ohne Umlaut-Probleme', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir);
    expect(vault.search('zettel')[0]?.path).toBe('Wissen/Zettelkasten.md');
    expect(vault.search('prufungsstress').map((h) => h.path)).toEqual(['Ziele/Fundament.md']);
    const hit = vault.search('Gehirn')[0];
    expect(hit?.snippet).toContain('«Gehirn»');
    expect(vault.search('   ')).toEqual([]);
    // Sonderzeichen in der Eingabe brechen die Abfrage nicht
    expect(() => vault.search('"(cortex*')).not.toThrow();
  });

  it('löst Links wie Obsidian auf und findet Backlinks', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir);
    const cortex = vault.get('Projekte/Cortex.md');
    expect(cortex?.outgoing[0]).toMatchObject({ target: 'Zettelkasten', resolved: 'Wissen/Zettelkasten.md' });
    // Zwei Notizen heißen „Cortex“: der kürzere Pfad gewinnt ([[Cortex]] → Archiv/Cortex.md wäre gleich lang, also alphabetisch)
    const zettel = vault.get('Wissen/Zettelkasten.md');
    expect(zettel?.outgoing[0]?.resolved).toBe('Archiv/Cortex.md');
    expect(zettel?.backlinks.map((b) => b.path)).toEqual(['Projekte/Cortex.md']);
  });

  it('liefert offene Aufgaben nach Fälligkeit', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir);
    const open_ = vault.tasks();
    expect(open_).toHaveLength(1);
    expect(open_[0]).toMatchObject({ text: 'Indexer testen', due: '2026-11-05', priority: 'high', path: 'Projekte/Cortex.md' });
    expect(vault.tasks({ status: 'all' })).toHaveLength(2);
  });

  it('liest beim zweiten Start nur geänderte Dateien und entfernt gelöschte', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    let vault = await open(vaultPath, dataDir);
    await vault.close();
    cleanups.pop();

    rmSync(join(vaultPath, 'Archiv/Cortex.md'));
    write(vaultPath, 'Wissen/Neu.md', '# Neu\nfrisch');
    const future = new Date(Date.now() + 5000);
    write(vaultPath, 'Ziele/Fundament.md', '---\ntype: goal\nhorizon: year\nprogress: 50\nprojects: ["[[Cortex]]"]\n---\n');
    utimesSync(join(vaultPath, 'Ziele/Fundament.md'), future, future);

    vault = await open(vaultPath, dataDir);
    const paths = vault.list().map((n) => n.path);
    expect(paths).toContain('Wissen/Neu.md');
    expect(paths).not.toContain('Archiv/Cortex.md');
    expect(vault.get('Ziele/Fundament.md')?.frontmatter.horizon).toBe('year');
  });

  it('markiert unvollständige Notizen zum Aufräumen', async () => {
    // „beworben“ ist erlaubt (deutsche Status), „vielleicht“ nicht
    const { vaultPath, dataDir } = tempVault({ 'Jobs/Job.md': '---\ntype: job\ncompany: Beispiel AG\nstatus: vielleicht\n---\n' });
    const vault = await open(vaultPath, dataDir);
    const [job] = vault.list();
    expect(job?.issues).toEqual(expect.arrayContaining(['role fehlt', 'url fehlt']));
    expect(job?.issues.some((i) => i.startsWith('status ungültig'))).toBe(true);
    expect(vault.stats().issues).toBe(1);
  });
});

describe('Watcher', () => {
  it('meldet neue, geänderte und gelöschte Notizen', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir, true);

    const added = waitFor(vault, (e) => e.kind === 'upsert' && e.note.path === 'Inbox/Idee.md');
    write(vaultPath, 'Inbox/Idee.md', '# Idee\nSprachnotizen sortieren #inbox');
    const addEvent = await added;
    expect(addEvent.kind === 'upsert' && addEvent.note.tags).toEqual(['inbox']);
    expect(vault.search('Sprachnotizen')[0]?.path).toBe('Inbox/Idee.md');

    const changed = waitFor(
      vault,
      (e) => e.kind === 'upsert' && e.note.path === 'Inbox/Idee.md' && e.note.title === 'Bessere Idee',
    );
    write(vaultPath, 'Inbox/Idee.md', '# Bessere Idee\nText');
    await changed;

    const removed = waitFor(vault, (e) => e.kind === 'remove' && e.path === 'Inbox/Idee.md');
    rmSync(join(vaultPath, 'Inbox/Idee.md'));
    await removed;
    expect(vault.get('Inbox/Idee.md')).toBeNull();
  });

  it('übergeht ignorierte Ordner und liest bei geänderter .cortexignore neu ein', async () => {
    const { vaultPath, dataDir } = tempVault(FILES);
    const vault = await open(vaultPath, dataDir, true);

    write(vaultPath, 'Privat/Neu.md', 'bleibt draußen');
    const rescan = waitFor(vault, (e) => e.kind === 'rescan');
    write(vaultPath, '.cortexignore', 'Archiv/\n');
    await rescan;

    const paths = vault.list().map((n) => n.path);
    expect(paths).toContain('Privat/Tagebuch.md');
    expect(paths).toContain('Privat/Neu.md');
    expect(paths).not.toContain('Archiv/Cortex.md');
  });
});

describe('toFtsQuery', () => {
  it('macht aus Eingaben sichere Präfix-Abfragen', () => {
    expect(toFtsQuery('deep work')).toBe('"deep"* "work"*');
    expect(toFtsQuery('"(x*')).toBe('"x"*');
    expect(toFtsQuery('  ')).toBeNull();
  });
});
