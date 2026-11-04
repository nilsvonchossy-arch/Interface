import { devices, test, type Browser } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// Abnahme-Screenshots für docs/screens/phase-1 (pnpm screens). Kein Test im engeren Sinn.

const OUT = path.resolve(import.meta.dirname, '../../../docs/screens/phase-1');
mkdirSync(OUT, { recursive: true });

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const MOBILE = { ...devices['iPhone 13'], deviceScaleFactor: 2, defaultBrowserType: undefined };

async function shoot(
  browser: Browser,
  baseURL: string,
  name: string,
  url: string,
  opts: {
    theme: 'dark' | 'light';
    device: typeof DESKTOP | typeof MOBILE;
    accent?: string;
    before?: (p: import('@playwright/test').Page) => Promise<void>;
  },
) {
  const context = await browser.newContext({ ...opts.device, baseURL });
  await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), opts.theme);
  if (opts.accent) await context.addCookies([{ name: 'cortex-accent', value: opts.accent, url: baseURL }]);
  const page = await context.newPage();
  await page.goto(url);
  // Nicht auf „networkidle“ warten: Die Live-Verbindung (SSE) bleibt offen.
  await page.locator('#inhalt').waitFor();
  await page.waitForTimeout(1200);
  if (opts.before) await opts.before(page);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  await context.close();
}

test('Screenshots Phase 1', async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const base = baseURL!;
  for (const theme of ['dark', 'light'] as const) {
    await shoot(browser, base, `heute-${theme}-desktop`, '/', { theme, device: DESKTOP });
    await shoot(browser, base, `heute-${theme}-handy`, '/', { theme, device: MOBILE });
    await shoot(browser, base, `brain-${theme}-desktop`, `/brain?note=${encodeURIComponent('Projekte/Cortex.md')}`, {
      theme,
      device: DESKTOP,
    });
    await shoot(browser, base, `styleguide-${theme}-desktop`, '/design', { theme, device: DESKTOP });
  }
  for (const accent of ['koralle', 'mint']) {
    await shoot(browser, base, `heute-dark-desktop-${accent}`, '/', { theme: 'dark', device: DESKTOP, accent });
  }
  await shoot(browser, base, 'befehlspalette-dark-desktop', '/', {
    theme: 'dark',
    device: DESKTOP,
    before: async (page) => {
      await page.keyboard.press('ControlOrMeta+k');
      await page.getByRole('combobox').fill('ziel');
      await page.waitForTimeout(600);
    },
  });
  await shoot(browser, base, 'ki-dock-dark-handy', '/', {
    theme: 'dark',
    device: MOBILE,
    before: async (page) => {
      await page.getByRole('button', { name: 'KI fragen' }).click();
      await page.waitForTimeout(600);
    },
  });
});
