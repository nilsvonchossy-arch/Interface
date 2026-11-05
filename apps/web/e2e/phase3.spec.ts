import { expect, test } from '@playwright/test';
import { warmUp } from './warmup';

// Gate von Phase 3: Heute und Kalender zeigen echte Termine (hier aus dem erfundenen Demo-Kalender im Vault),
// Projektkarten zeigen letzte Commits und offene Issues (GitHub im Testmodus mit erfundenen Daten).

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/kalender', '/', '/projekte']);
});

test('Kalender: Woche mit Terminen aus der .ics im Vault und Fristen aus den Aufgaben', async ({ page }) => {
  await page.goto('/kalender?datum=2026-11-11');
  const week = page.getByTestId('calendar-week');
  const monday = week.getByRole('region', { name: 'Montag, 9. November' });
  await expect(monday).toContainText('Vorlesung Statistik');
  await expect(monday).toContainText('12:00–13:30');
  await expect(monday).toContainText('Hörsaal 3');
  await expect(week.getByRole('region', { name: 'Dienstag, 10. November' })).toContainText('Zahnarzt');
  await expect(week.getByRole('region', { name: 'Donnerstag, 12. November' })).toContainText('Abgabe Übungsblatt 5');
  // Frist aus planung/aufgaben.md (A0001, 14.11.) und Kurstermin aus dem Frontmatter
  await expect(week.getByRole('region', { name: 'Samstag, 14. November' })).toContainText('A0001 Hochbeet bauen');
  await expect(week.getByRole('region', { name: 'Donnerstag, 12. November' })).toContainText('Quiz 1 ende');
  await expect(page.getByTestId('calendar-sources')).toContainText('outputs/kalender/2026-11-01-01/Demo-Kalender.ics');

  // Filter: nur Uni
  await page.getByRole('group', { name: 'Nach Kategorie filtern' }).getByRole('button', { name: /^Uni/ }).click();
  await expect(monday).toContainText('Vorlesung Statistik');
  await expect(monday).not.toContainText('Lernblock');

  // Weiterblättern
  await page.getByRole('button', { name: 'Nächste Woche' }).click();
  await expect(page).toHaveURL(/datum=2026-11-18/);
  await expect(page.getByTestId('calendar-week').getByRole('region', { name: 'Montag, 16. November' })).toContainText(
    'Vorlesung Statistik',
  );
});

test('Kalender: Monatsansicht, Klick auf einen Tag öffnet die Woche', async ({ page }) => {
  await page.goto('/kalender?datum=2026-11-11&ansicht=monat');
  const month = page.getByTestId('calendar-month');
  const day = month.getByRole('button', { name: /^Donnerstag, 12\. November, \d+ Einträge$/ });
  await expect(day).toBeVisible();
  await day.click();
  await expect(page.getByTestId('calendar-week')).toBeVisible();
  await expect(page).toHaveURL(/datum=2026-11-12$/);
});

test('Heute: Termine aus dem Vault-Kalender und echte offene Aufgaben', async ({ page }) => {
  await page.goto('/');
  const agenda = page.locator('section', { has: page.getByRole('heading', { name: 'Termine', exact: true }) });
  await expect(agenda.getByText('Lernblock (Demo)')).toBeVisible();
  await expect(agenda).toContainText('Aus dem Kalender deines Vaults');
  // Aufgaben aus dem Demo-Vault statt der Beispiel-Liste
  const tasks = page.locator('section', { has: page.getByRole('heading', { name: 'Fällige Aufgaben' }) });
  await expect(tasks).not.toContainText('Vault-Pfad für Cortex festlegen 📅');
});

test('Projekte: Projektkarte mit letztem Commit und offenen Issues, übrige Repos separat', async ({ page }) => {
  await page.goto('/projekte');
  const cortex = page.locator('[data-path="Projekte/Cortex.md"]');
  await expect(cortex.getByTestId('project-commit')).toContainText('Kalender-Screen mit Wochenansicht');
  await expect(cortex).toContainText('2 Issues');
  await expect(page.getByTestId('github-others')).toContainText('wetter-bot');
});
