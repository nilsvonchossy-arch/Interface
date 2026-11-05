import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { warmUp } from './warmup';

// Gate von Phase 4 (mit der gespielten KI, CORTEX_AI=mock): „Was steht diese Woche an?“ liest Kalender und Todos
// über die Werkzeuge und antwortet mit Verweisen auf Notizen. Schreibaktionen erscheinen als Bestätigungs-Chip und
// ändern den Vault erst nach dem Klick.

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

const dock = (page: Page) => page.getByTestId('ki-dock');

async function ask(page: Page, question: string) {
  const input = dock(page).getByLabel('Frage an Cortex');
  await input.fill(question);
  await input.press('Enter');
  // Fertig, wenn der Senden-Knopf zurück ist
  await expect(dock(page).getByRole('button', { name: 'Senden' })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/', '/brain']);
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(dock(page)).toHaveAttribute('data-state', 'open');
  // Jeder Test mit leerem Gespräch (erst nach dem Laden des letzten Gesprächs)
  await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const fresh = dock(page).getByRole('button', { name: 'Neues Gespräch' });
  if (await fresh.isVisible()) await fresh.click();
});

test('Gate: „Was steht diese Woche an?“ liest Kalender und Todos und verweist auf Notizen', async ({ page }) => {
  await expect(dock(page)).toContainText('Test-KI');
  await dock(page).getByRole('button', { name: 'Was steht diese Woche an?' }).click();
  const answer = dock(page).getByTestId('chat-answer').last();
  await expect(answer).toContainText('Diese Woche steht an');
  // Termin aus dem Demo-Kalender (täglich) und Aufgaben mit Frist aus dem Vault
  await expect(answer).toContainText('Lernblock (Demo)');
  await expect(answer).toContainText('Drei Videos drehen');

  const chips = answer.getByTestId('tool-chip');
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toContainText('Kalender lesen');
  await expect(chips.nth(1)).toContainText('Aufgaben lesen');
  await expect(chips.nth(0)).toHaveAttribute('data-status', 'done');

  // Verweise führen ins Brain zur Notiz, aus der die Aufgabe stammt
  const ref = answer.getByRole('link', { name: 'Sauber getestet' }).first();
  await expect(ref).toHaveAttribute('href', '/brain?note=Projekte%2FSauber%20getestet.md');
  await ref.click();
  await expect(page).toHaveURL(/\/brain\?note=Projekte%2FSauber/);
  await expect(page.locator('#inhalt')).toContainText('Drei Videos drehen');
});

test('Abhaken erst nach Bestätigung: Chip, Klick, Datei und Commit', async ({ page }) => {
  const before = readFileSync(register(), 'utf8');
  await ask(page, 'Hak A0005 ab');
  const proposal = dock(page).getByTestId('proposal');
  await expect(proposal).toContainText('Abhaken: A0005 Kompost umsetzen');
  await expect(proposal).toHaveAttribute('data-status', 'pending');
  // Noch nichts geschrieben
  expect(readFileSync(register(), 'utf8')).toBe(before);

  await proposal.getByRole('button', { name: 'Ausführen' }).click();
  await expect(proposal).toHaveAttribute('data-status', 'done');
  await expect(proposal).toContainText(/erledigt \(Commit [0-9a-f]{7}\)/);
  await expect.poll(() => readFileSync(register(), 'utf8')).toContain('| A0005 | Kompost umsetzen | Garten; P0002 | erledigt |');
  await expect.poll(() => historyLog()[0]).toBe('cortex: Aufgabe erledigt: A0005 Kompost umsetzen');

  // Verlauf bleibt nach dem Neuladen, der Chip zeigt das Ergebnis
  await page.reload();
  await expect(dock(page).getByTestId('proposal')).toHaveAttribute('data-status', 'done');
  await expect(dock(page)).toContainText('Hak A0005 ab');
});

test('Abgelehnte Vorschläge ändern nichts', async ({ page }) => {
  const before = readFileSync(register(), 'utf8');
  await ask(page, 'Neue Aufgabe: Gießkanne kaufen');
  const proposal = dock(page).getByTestId('proposal');
  await expect(proposal).toContainText('Neue Aufgabe: Gießkanne kaufen');
  await proposal.getByRole('button', { name: 'Nein' }).click();
  await expect(proposal).toHaveAttribute('data-status', 'rejected');
  await expect(proposal).toContainText('Abgelehnt');
  expect(readFileSync(register(), 'utf8')).toBe(before);
});

test('Inbox-Notizen schreibt die KI ohne Rückfrage', async ({ page }) => {
  await ask(page, 'Merk dir: Buchtipp Statistik für Einsteiger');
  const answer = dock(page).getByTestId('chat-answer').last();
  await expect(answer).toContainText('Notiert in');
  await expect(answer.getByTestId('tool-chip')).toContainText('In die Inbox schreiben');
  const inbox = path.join(vault(), '00 Inbox');
  await expect.poll(() => readdirSync(inbox).some((f) => f.endsWith('Buchtipp Statistik für Einsteiger.md'))).toBe(true);
  expect(existsSync(path.join(vault(), '.git'))).toBe(false);
});

test('axe: Dock mit Gespräch und Vorschlag, hell und dunkel', async ({ page, context }) => {
  await ask(page, 'Neue Aufgabe: Zaun streichen');
  await expect(dock(page).getByTestId('proposal')).toBeVisible();
  for (const theme of ['light', 'dark'] as const) {
    await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
    await page.reload();
    await expect(dock(page).getByTestId('proposal')).toBeVisible();
    await page.waitForTimeout(1200);
    const results = await new AxeBuilder({ page })
      .include('[data-testid="ki-dock"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      theme,
    ).toEqual([]);
  }
});
