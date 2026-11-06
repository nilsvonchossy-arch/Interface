import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { warmUp } from './warmup';

// axe-Prüfung (WCAG 2.1 AA) für die wichtigsten Seiten, hell und dunkel.
// Fehler der Stufen „serious“ und „critical“ lassen den Test scheitern.

const PAGES = [
  '/',
  '/brain',
  '/brain?ansicht=graph',
  '/design',
  '/todos',
  '/projekte',
  '/ziele',
  '/uni',
  '/kalender',
  '/kalender?ansicht=monat',
  '/maerkte',
  '/lagebild',
  '/agenten',
];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, PAGES);
});

for (const theme of ['dark', 'light'] as const) {
  for (const path of PAGES) {
    test(`axe ${theme} ${path}`, async ({ page, context }) => {
      await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
      await page.goto(path);
      // Nicht auf „networkidle“ warten: Die Live-Verbindung (SSE) bleibt offen.
      await page.locator('#inhalt').waitFor();
      // Einblend-Animation abwarten: halb durchsichtiger Text hätte zu wenig Kontrast.
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('#inhalt > div')!).opacity).catch(() => 'lädt'))
        .toBe('1');
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const summary = serious.map(
        (v) =>
          `${v.id}: ${v.help}\n  ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(' '))
            .join('\n  ')}`,
      );
      expect(summary, summary.join('\n')).toEqual([]);
    });
  }
}
