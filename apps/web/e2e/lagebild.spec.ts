import { expect, test, type Page } from '@playwright/test';
import { warmUp } from './warmup';

// Lagebild in Cortex (Phase 6, erfundene Testfolge): Folge eingebettet, Meldungen mit Fakten und Hintergrund,
// Nachfragen an die KI mit der Meldung als Kontext, Briefing auf Heute.

const dock = (page: Page) => page.getByTestId('ki-dock');

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/lagebild', '/']);
});

test('Lagebild: Meldungen mit Format, Hintergrund, Zeitleiste und Quellen', async ({ page }) => {
  await page.goto('/lagebild');
  await expect(page.getByRole('heading', { level: 1, name: 'Lagebild' })).toBeVisible();
  await expect(page.locator('#inhalt')).toContainText('Folge 7');
  await expect(page.locator('#inhalt')).toContainText('Testdaten');

  const stories = page.getByTestId('lagebild-story');
  await expect(stories).toHaveCount(3);
  const fokus = page.locator('[data-story="nordland"]');
  await expect(fokus).toContainText('Im Fokus');
  await expect(fokus.getByRole('img', { name: 'Relevanz 5 von 5' })).toBeVisible();
  await expect(fokus.getByRole('heading', { name: 'Nordland: Recherche deckt geheime Verträge auf' })).toBeVisible();
  const bg = fokus.getByTestId('lagebild-background');
  await expect(bg).toContainText('Baukraft hatte 2024 die Ausschreibung');
  await expect(bg.getByRole('list', { name: 'Wer steht wo' })).toContainText('Verkehrsministerium');
  await expect(bg).toContainText('Rechnungshof bemängelt fehlende Angebote');
  await expect(fokus.getByRole('link', { name: /Beispiel-Rundfunk/ })).toHaveAttribute(
    'href',
    'https://example.com/hintergrund/nordland',
  );

  // Alle Fakten aufklappen
  await fokus.getByText('Alle geprüften Fakten (6)').click();
  await expect(fokus).toContainText('Die Verträge haben ein Volumen von 2,4 Milliarden Euro.');

  // Vergleich der zweiten Meldung
  await expect(
    page.locator('[data-story="chips"]').getByRole('img', { name: /Geplante Kosten: 2025 8 Mrd\. €, jetzt 11 Mrd\. €/ }),
  ).toBeVisible();

  // Player lädt erst nach Klick
  await expect(page.getByTestId('lagebild-player')).toHaveCount(0);
  await page.getByRole('button', { name: 'Folge abspielen' }).click();
  await expect(page.getByTestId('lagebild-player')).toHaveAttribute('title', 'Lagebild-Folge');
});

test('Nachfragen: Frage landet im KI-Dock, die Antwort nutzt Fakten, Hintergrund und Quellen', async ({ page }) => {
  await page.goto('/lagebild');
  await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const fresh = dock(page).getByRole('button', { name: 'Neues Gespräch' });
  if (await fresh.isVisible()) await fresh.click();

  await page.locator('[data-story="nordland"]').getByRole('button', { name: 'Nachfragen' }).click();
  const input = dock(page).getByLabel('Frage an Cortex');
  await expect(input).toHaveValue('Was steckt hinter „Verträge in Nordland“? Erklär mir den Hintergrund.');
  await expect(input).toBeFocused();
  await expect(dock(page).getByTestId('chat-context')).toContainText('Zu: Nordland: Recherche deckt geheime Verträge auf');

  await input.press('Enter');
  const answer = dock(page).getByTestId('chat-answer').last();
  await expect(answer).toContainText('Hintergrund:');
  await expect(answer).toContainText('Rechnungshof hatte schon im Frühjahr fehlende Vergleichsangebote bemängelt');
  await expect(answer).toContainText('Quellen: Nordland Zeitung, Beispiel-Rundfunk.');
  await expect(answer.getByTestId('tool-chip')).toContainText('Meldung lesen');
  // Der Bezug gilt nur für diese eine Frage
  await expect(dock(page).getByTestId('chat-context')).toHaveCount(0);
});

test('Heute: Tagesbriefing kommt aus dem Lagebild und führt zum Bereich', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Tagesbriefing' }) });
  await expect(card).toContainText('Lagebild · Folge 7');
  await expect(card).toContainText('Recherche deckt');
  await expect(card).toContainText('Testdaten');
  await card.getByRole('link', { name: 'Lagebild Folge 7 öffnen' }).click();
  await expect(page).toHaveURL(/\/lagebild$/);
});
