import { expect, test } from '@playwright/test';
import { warmUp } from './warmup';

// Checkliste der Design-Vorlage (Abschnitt 6): reduzierte Bewegung und schnelles Durchklicken.

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/', '/brain', '/todos', '/ziele', '/uni']);
});

test('Bewegung reduzieren: kein Blur, kein Versatz, Zahlen sofort am Endwert', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  // Nach 300 ms ist alles sichtbar (statt gestaffelt über ~1,2 s)
  await page.waitForTimeout(300);
  const card = page.locator('[data-slot="card"]').first();
  await expect(card).toHaveCSS('opacity', '1');
  await expect(card).toHaveCSS('filter', 'none');
  // Echte Zahl aus dem Vault (seit Phase 3), sofort am Endwert
  const { tasks } = (await (await page.request.get('/api/tasks')).json()) as { tasks: unknown[] };
  await expect(page.getByText('Offene Aufgaben').locator('xpath=ancestor::section[1]')).toContainText(String(tasks.length));
});

test('Schnelles Durchklicken hinterlässt keine hängenden Zustände', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');
  for (const label of ['Brain', 'Todos', 'Ziele', 'Heute', 'Uni', 'Brain']) {
    await page.locator(`aside nav a[aria-label="${label}"]`).click();
    await page.waitForTimeout(40);
  }
  await expect(page).toHaveURL(/\/brain$/);
  await expect(page.locator('.page-leaving')).toHaveCount(0);
  await expect(page.locator('aside [aria-current="page"]')).toHaveAttribute('aria-label', 'Brain');
  await expect(page.getByTestId('note-list')).toBeVisible();
  // Inhalt ist nach dem Einblenden vollständig da
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-slot="card"]').first()).toHaveCSS('opacity', '1');
});
