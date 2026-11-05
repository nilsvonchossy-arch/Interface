import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { warmUp } from './warmup';

// Nachfragen (IDEEN.md, Abschnitt 11): Im passenden Tab fragt das Gehirn nach fehlenden Infos.
// Demo-Vault: Der Zwischentest in Marketing war am 28.10., zwei Aufgaben vom 4.11. sind überfällig.

const vault = () => process.env.CORTEX_E2E_VAULT!;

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
  await warmUp(browser, ['/uni', '/todos']);
});

test('Uni: nach dem Zwischentest fragt das Gehirn nach dem Ergebnis und trägt es in die Kursnotiz ein', async ({ page }) => {
  await page.goto('/uni');
  const card = page.getByTestId('questions');
  const question = card.getByTestId('question').filter({ hasText: 'Wie lief Zwischentest?' });
  await expect(question).toContainText('Marketing Grundlagen');
  await expect(question).toContainText('Mi 28.10.');

  await question.getByLabel('Ergebnis').fill('1,7');
  await question.getByRole('button', { name: 'Eintragen' }).click();
  await expect(question.getByRole('status')).toContainText('Zwischentest: 1,7 eingetragen');

  const note = path.join(vault(), 'Uni', 'Marketing.md');
  await expect.poll(() => readFileSync(note, 'utf8')).toContain('| Zwischentest | 28.10.2026 | 1,7 |');
  await expect.poll(() => historyLog()[0]).toMatch(/^cortex: Ergebnis eingetragen: Zwischentest \(Marketing Grundlagen/);

  // Die Kurskarte zeigt das Ergebnis, die Frage ist weg (auch nach dem Neuladen)
  const course = page.locator('[data-path="Uni/Marketing.md"]');
  await expect(course.getByTestId('course-results')).toContainText('Zwischentest · 1,7');
  await page.reload();
  await expect(page.getByTestId('question').filter({ hasText: 'Wie lief Zwischentest?' })).toHaveCount(0);
});

test('Todos: überfällige Aufgabe mit neuer Frist, „Später“ blendet bis morgen aus', async ({ page }) => {
  await page.goto('/todos');
  const card = page.getByTestId('questions');
  const vaultPfad = card.getByTestId('question').filter({ hasText: 'Vault-Pfad für Cortex festlegen' });
  await expect(vaultPfad).toContainText('war fällig');

  await vaultPfad.getByRole('button', { name: 'Neue Frist' }).click();
  await vaultPfad.getByLabel('Neue Frist').fill('2026-12-01');
  await vaultPfad.getByRole('button', { name: 'Speichern' }).click();
  await expect(vaultPfad.getByRole('status')).toContainText('Neue Frist eingetragen');
  const daily = path.join(vault(), 'Daily', '2026-11-04.md');
  await expect.poll(() => readFileSync(daily, 'utf8')).toContain('- [ ] Vault-Pfad für Cortex festlegen 📅 2026-12-01 🔺');

  const vorlesung = card.getByTestId('question').filter({ hasText: 'Vorlesung nachbereiten' });
  const before = readFileSync(daily, 'utf8');
  await vorlesung.getByRole('button', { name: 'Später' }).click();
  await expect(vorlesung.getByRole('status')).toContainText('morgen');
  await page.reload();
  await expect(page.getByTestId('question').filter({ hasText: 'Vorlesung nachbereiten' })).toHaveCount(0);
  // „Später“ schreibt nichts in den Vault
  expect(readFileSync(daily, 'utf8')).toBe(before);
});

test('Ungültige Antworten werden abgelehnt, ohne zu schreiben', async ({ request }) => {
  const res = await request.post('/api/questions', {
    headers: { origin: 'http://localhost:3100' },
    data: { id: 'field:gibt-es-nicht:ects', action: 'save', value: '6' },
  });
  expect(res.status()).toBe(404);
  const foreign = await request.post('/api/questions', {
    headers: { origin: 'http://boese.example' },
    data: { id: 'x', action: 'never' },
  });
  expect(foreign.status()).toBe(403);
});
