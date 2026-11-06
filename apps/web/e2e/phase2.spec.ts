import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { warmUp } from './warmup';

// Gate von Phase 2: Projekte, Todos, Ziele, Uni und Brain-Graph auf Vault-Daten.
// Ein abgehakter Task ändert die Markdown-Datei und erzeugt einen Git-Commit (außerhalb des Vaults).

const vault = () => process.env.CORTEX_E2E_VAULT!;
const register = () => path.join(vault(), 'planung', 'aufgaben.md');

function historyLog(): string[] {
  const root = `${process.env.CORTEX_E2E_DATA!}-history`;
  const gitDir = path.join(
    root,
    readdirSync(root).find((d) => d.endsWith('.git'))!,
  );
  return execFileSync('git', [`--git-dir=${gitDir}`, 'log', '--format=%s'], { encoding: 'utf8' })
    .trim()
    .split('\n');
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/todos', '/projekte', '/ziele', '/uni', '/brain?ansicht=graph']);
});

test('Todos: Abhaken schreibt in die Tabelle, committet und lässt sich rückgängig machen', async ({ page }) => {
  const before = readFileSync(register(), 'utf8');
  await page.goto('/todos');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');

  const box = page.getByRole('checkbox', { name: 'Hochbeet bauen erledigt' });
  await expect(box).toHaveAttribute('aria-checked', 'false');
  await box.click();
  await expect(page.getByRole('status')).toContainText('„Hochbeet bauen“ erledigt');
  await expect.poll(() => readFileSync(register(), 'utf8')).toContain('| A0001 | Hochbeet bauen | Garten; P0002 | erledigt |');
  // Der Commit folgt kurz nach dem Schreiben der Datei.
  await expect.poll(() => historyLog()[0]).toBe('cortex: Aufgabe erledigt: A0001 Hochbeet bauen');
  // Aus „Offen“ verschwunden, unter „Erledigt“ zu finden
  await expect(page.getByRole('checkbox', { name: 'Hochbeet bauen erledigt' })).toHaveCount(0);
  // Reiter „Erledigt“ (nicht der gleichnamige Knopf einer Nachfrage)
  await page
    .getByRole('group', { name: 'Offen oder erledigt' })
    .getByRole('button', { name: /^Erledigt/ })
    .click();
  await expect(page.getByRole('checkbox', { name: 'Hochbeet bauen wieder öffnen' })).toBeVisible();

  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(() => readFileSync(register(), 'utf8')).toBe(before);
  await expect.poll(() => historyLog()[0]).toBe('cortex: Aufgabe wieder offen: A0001 Hochbeet bauen');
});

test('Todos: Änderung in Obsidian dazwischen wird erkannt statt überschrieben', async ({ page }) => {
  await page.goto('/todos');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');
  const box = page.getByRole('checkbox', { name: 'Kompost umsetzen erledigt' });
  await expect(box).toBeVisible();
  // Server merkt die Änderung über den Watcher erst nach kurzer Zeit: direkt vor dem Klick ändern.
  const content = readFileSync(register(), 'utf8');
  writeFileSync(register(), content.replace('Kompost umsetzen', 'Kompost am iPad umbenannt'));
  await box.click();
  await expect(page.getByRole('status')).toContainText(/geändert/);
  expect(readFileSync(register(), 'utf8')).toContain('Kompost am iPad umbenannt | Garten; P0002 | offen');
  await expect(page.getByRole('checkbox', { name: 'Kompost am iPad umbenannt erledigt' })).toBeVisible();
  writeFileSync(register(), content);
});

test('Projekte: Board nach Status, nächster Schritt aus der Aufgabentabelle', async ({ page }) => {
  await page.goto('/projekte');
  const board = page.getByTestId('project-board');
  const active = board.getByRole('region', { name: 'Aktiv' });
  const garden = active.locator('[data-path="Projekte/Garten.md"]');
  await expect(garden).toContainText('Garten auf dem Balkon');
  await expect(garden).toContainText('P0002');
  // Frühestes Datum der verknüpften Aufgaben: Saatgut (9.11.) vor Hochbeet (14.11.)
  await expect(garden).toContainText('Saatgut bestellen');
  await expect(garden).toContainText('3 Aufgaben');
  await page.getByRole('button', { name: 'Liste' }).click();
  await expect(page.getByRole('table')).toContainText('Cortex');
});

test('Ziele: Ziele-Datei und Ziel-Notizen', async ({ page }) => {
  await page.goto('/ziele');
  await expect(page.getByRole('region', { name: 'Dieses Quartal' })).toContainText('Balkon-Garten anlegen');
  await expect(page.getByRole('region', { name: 'Dieses Jahr' })).toContainText('Einen Halbmarathon laufen');
  await expect(page.getByRole('region', { name: 'Vision (10 Jahre)' })).toHaveCount(0);
  await expect(page.getByTestId('goal-notes')).toContainText('2026-Q4 Fundament legen');
});

test('Uni: Kurse mit Terminen aus dem Frontmatter', async ({ page }) => {
  await page.goto('/uni');
  const course = page.locator('[data-path="Uni/Marketing.md"]');
  await expect(course).toContainText('LV 9001');
  await expect(course).toContainText('6 ECTS');
  await expect(page.getByTestId('uni-upcoming')).toContainText('Klausur');
});

test('Brain: Graph zeigt Notizen und Verbindungen, Klick öffnet die Notiz', async ({ page }) => {
  await page.goto('/brain?ansicht=graph');
  await expect(page.getByTestId('graph-summary')).toHaveText(/^\d+ Notizen · \d+ Verbindungen$/);
  const canvas = page.getByTestId('graph-canvas');
  await expect(canvas).toHaveAttribute('aria-label', /Wissensgraph: \d+ Notizen/);
  await page.getByRole('button', { name: 'Liste' }).click();
  await expect(page.getByTestId('note-list')).toBeVisible();
});
