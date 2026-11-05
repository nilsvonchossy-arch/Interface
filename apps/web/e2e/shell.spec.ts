import { expect, test } from '@playwright/test';

// Gate von Phase 1: App-Shell mit Befehlspalette, KI-Dock, hell und dunkel.

test('Heute zeigt Begrüßung, Beispieldaten-Hinweis und die Karten', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Guten (Morgen|Tag|Abend)/ })).toBeVisible();
  // Termine und Aufgaben sind echt, einzelne Karten bleiben Beispiele bis Phase 6.
  await expect(page.getByText('Beispieldaten').first()).toBeVisible();
  for (const title of [
    'Top 3 für heute',
    'Fällige Aufgaben',
    'Termine',
    'Tagesbriefing',
    'Fokusprojekt',
    'Neue Agentenergebnisse',
  ]) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
});

test('Befehlspalette: Notiz suchen und im Brain öffnen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');
  await page.keyboard.press('ControlOrMeta+k');
  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();
  await palette.getByRole('combobox').fill('zettel');
  const hit = palette.getByRole('option', { name: /Zettelkasten/ });
  await expect(hit).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/brain\?note=/);
  await expect(page.getByTestId('note-detail').getByRole('heading', { level: 2 })).toHaveText('Zettelkasten');
});

test('Tastenkürzel G dann T öffnet Todos', async ({ page }) => {
  await page.goto('/');
  await page.locator('body').click({ position: { x: 600, y: 60 } });
  await page.keyboard.press('g');
  await page.keyboard.press('t');
  await expect(page).toHaveURL(/\/todos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Todos' })).toBeVisible();
});

test('KI-Dock schließt und öffnet sich, der Zustand bleibt nach dem Neuladen', async ({ page }) => {
  await page.goto('/');
  const dock = page.getByTestId('ki-dock');
  await expect(dock).toHaveAttribute('data-state', 'open');
  await page.getByRole('button', { name: 'KI-Dock schließen' }).click();
  await expect(dock).toHaveAttribute('data-state', 'closed');
  await page.reload();
  await expect(dock).toHaveAttribute('data-state', 'closed');
  await page.keyboard.press('ControlOrMeta+j');
  await expect(dock).toHaveAttribute('data-state', 'open');
  // Zeigt das letzte Gespräch oder die Begrüßung; das Eingabefeld ist immer da.
  await expect(dock.getByLabel('Frage an Cortex')).toBeVisible();
});

test('Hell/Dunkel wechselt und bleibt gespeichert (Standard hell wie in der Vorlage)', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/light/);
  await page.getByRole('button', { name: 'Hell oder dunkel umschalten' }).click();
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveClass(/dark/);
});

test('Sidebar: Indikator wandert sofort beim Klick, Tooltip beim Hover', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');
  const brain = page.locator('aside nav a[aria-label="Brain"]');
  await brain.hover();
  const tooltip = page.locator('aside [role="tooltip"]', { hasText: /^Brain$/ });
  await expect(tooltip).toHaveCSS('opacity', '1');
  await brain.click();
  await expect(brain).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(/\/brain$/);
  // Genau ein Indikator und eine Notch, am aktiven Eintrag
  await expect(page.locator('aside [aria-current="page"]')).toHaveCount(1);
});

test('Platzhalter-Screens und 404', async ({ page }) => {
  const screens: [string, string][] = [
    ['/agenten', 'Agenten kommt in Phase 6'],
    ['/maerkte', 'Märkte kommt in Phase 5'],
  ];
  for (const [path, title] of screens) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  const res = await page.goto('/gibt-es-nicht');
  expect(res?.status()).toBe(404);
});
