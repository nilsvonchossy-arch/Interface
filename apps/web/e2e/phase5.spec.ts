import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { warmUp } from './warmup';

// Gate von Phase 5 (gespielte KI und erfundene Kurse): „Wie steht der DAX?“ lässt in unter drei Sekunden einen
// animierten Chart auf der Bühne erscheinen. Pin übernimmt ihn ins Dashboard (Heute), gespeichert im Vault.

const vault = () => process.env.CORTEX_E2E_VAULT!;
const dashboard = () => path.join(vault(), 'outputs', 'cortex', 'dashboard.md');
const dock = (page: Page) => page.getByTestId('ki-dock');
const readDashboard = () => (existsSync(dashboard()) ? readFileSync(dashboard(), 'utf8') : '');

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/', '/maerkte']);
});

test('Gate: „Wie steht der DAX?“ zeigt in unter 3 s einen Chart auf der Bühne, Pin bringt ihn auf Heute', async ({ page }) => {
  await page.goto('/');
  await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const fresh = dock(page).getByRole('button', { name: 'Neues Gespräch' });
  if (await fresh.isVisible()) await fresh.click();

  const input = dock(page).getByLabel('Frage an Cortex');
  await input.fill('Wie steht der DAX?');
  const t0 = Date.now();
  await input.press('Enter');
  const stage = page.getByTestId('stage');
  const card = stage.getByTestId('visual').filter({ hasText: 'DAX' });
  await expect(card.getByRole('img', { name: /^DAX: von/ })).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(3000);

  await expect(card).toContainText('6 Monate · Testdaten');
  await expect(card).toContainText('Aktuell');
  await expect(dock(page).getByTestId('chat-answer').last()).toContainText('Auf der Bühne');
  await expect(dock(page).getByTestId('visual-chip')).toContainText('DAX');

  // Pin: Dashboard-Notiz entsteht im Vault, ohne Kursdaten (die werden beim Anzeigen frisch geladen)
  await card.getByRole('button', { name: 'Anpinnen' }).click();
  await expect(card.getByRole('button', { name: 'Angepinnt' })).toBeVisible();
  await expect.poll(() => existsSync(dashboard())).toBe(true);
  const note = readFileSync(dashboard(), 'utf8');
  expect(note).toContain('```cortex-card');
  expect(note).toContain('"source":{"kind":"market","symbol":"^GDAXI","range":"6mo"}');
  expect(note).not.toContain('"series"');

  // Bühne schließen (Escape), Heute zeigt den angepinnten Chart
  await page.keyboard.press('Escape');
  await expect(stage).toHaveCount(0);
  await page.reload();
  const pinned = page.getByTestId('pinned');
  await expect(pinned.getByRole('img', { name: /^DAX: von/ })).toBeVisible();

  // Über den Chip im Chat kommt die Karte zurück auf die Bühne
  await dock(page).getByTestId('visual-chip').first().click();
  await expect(page.getByTestId('stage').getByTestId('visual')).toHaveCount(1);
  await page.keyboard.press('Escape');

  // Lösen
  await pinned.getByRole('button', { name: 'Lösen' }).click();
  await expect(pinned).toHaveCount(0);
  await expect.poll(() => readFileSync(dashboard(), 'utf8')).not.toContain('```cortex-card');
});

test('Bühne auch für andere Themen: Kennzahlen', async ({ page }) => {
  await page.goto('/');
  await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const input = dock(page).getByLabel('Frage an Cortex');
  await input.fill('Zeig mir meine Kennzahlen');
  await input.press('Enter');
  const card = page.getByTestId('stage').getByTestId('visual').filter({ hasText: 'Dein Überblick' });
  await expect(card).toHaveAttribute('data-type', 'kpis');
  await expect(card).toContainText('Offene Aufgaben');
});

test('Märkte: Watchlist, Chart wechseln, Wert suchen und hinzufügen', async ({ page }) => {
  await page.goto('/maerkte');
  const list = page.getByTestId('watchlist');
  for (const name of ['DAX', 'S&P 500', 'MSCI World (iShares Core)', 'Bitcoin', 'Euro/Dollar', 'Gold']) {
    await expect(list).toContainText(name);
  }
  const chart = page.getByTestId('market-chart');
  await expect(chart.getByRole('img', { name: /^DAX: von/ })).toBeVisible();

  await list.getByRole('button', { name: /^Bitcoin BTC-EUR/ }).click();
  await expect(chart.getByRole('img', { name: /^Bitcoin: von/ })).toBeVisible();
  await page.getByRole('group', { name: 'Zeitraum' }).getByRole('button', { name: '1 J' }).click();
  await expect(chart).toContainText('1 Jahr');
  await page.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Kerzen' }).click();
  await expect(chart.getByRole('img', { name: /^Bitcoin: von/ })).toBeVisible();

  await page.getByLabel('Wert suchen').fill('SAP');
  await page.getByRole('button', { name: 'Suche starten' }).click();
  await page
    .getByRole('list', { name: 'Suchergebnisse' })
    .getByRole('button', { name: /SAP SE/ })
    .click();
  await expect(list).toContainText('SAP.DE');
  await expect.poll(() => readDashboard()).toContain('"SAP.DE"');

  await list.getByRole('button', { name: 'SAP.DE aus der Watchlist nehmen' }).click();
  await expect(list).not.toContainText('SAP.DE');
  await expect.poll(() => readDashboard()).not.toContain('"SAP.DE"');
});

test('axe: Bühne mit Chart, hell und dunkel', async ({ page, context }) => {
  for (const theme of ['light', 'dark'] as const) {
    await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
    await page.goto('/');
    await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
    const input = dock(page).getByLabel('Frage an Cortex');
    await input.fill('Wie steht Bitcoin?');
    await input.press('Enter');
    await expect(page.getByTestId('stage').getByRole('img', { name: /^Bitcoin: von/ })).toBeVisible();
    await page.waitForTimeout(1300);
    const results = await new AxeBuilder({ page })
      .include('[data-testid="stage"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      theme,
    ).toEqual([]);
  }
});

test('Handy: Bühne liegt im KI-Blatt und lässt sich bedienen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('nav[aria-label="Navigation"]').getByRole('button', { name: 'KI fragen' }).click();
  const sheet = page.getByRole('dialog', { name: 'KI-Dock' });
  await expect(sheet.getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const input = sheet.getByLabel('Frage an Cortex');
  await input.fill('Wie steht Gold?');
  await input.press('Enter');
  const stage = sheet.locator('[data-testid="stage"][data-variant="sheet"]');
  await expect(stage.getByRole('img', { name: /^Gold: von/ })).toBeVisible();
  // Bedienbar (liegt im Dialog): Schließen führt zurück zum Chat
  await stage.getByRole('button', { name: 'Bühne schließen' }).click();
  await expect(stage).toHaveCount(0);
  await expect(sheet.getByTestId('visual-chip').filter({ hasText: 'Gold' })).toBeVisible();
});
