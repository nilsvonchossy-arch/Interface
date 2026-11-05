import { devices, test, type Browser } from '@playwright/test';
import { warmUp } from './warmup';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// Abnahme-Screenshots für docs/screens/phase-1 (pnpm screens). Kein Test im engeren Sinn.

const OUT = path.resolve(import.meta.dirname, '../../../docs/screens/design-v18');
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
  const page = await context.newPage();
  await page.goto(url);
  // Nicht auf „networkidle“ warten: Die Live-Verbindung (SSE) bleibt offen.
  await page.locator('#inhalt').waitFor();
  await page.waitForTimeout(2200); // Intro und Count-ups auslaufen lassen
  if (opts.before) await opts.before(page);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  await context.close();
}

test('Screenshots Phase 1', async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  const base = baseURL!;
  await warmUp(browser, ['/', '/brain', '/design']);
  for (const theme of ['light', 'dark'] as const) {
    await shoot(browser, base, `heute-${theme}-desktop`, '/', { theme, device: DESKTOP });
    await shoot(browser, base, `heute-${theme}-handy`, '/', { theme, device: MOBILE });
    await shoot(browser, base, `brain-${theme}-desktop`, `/brain?note=${encodeURIComponent('Projekte/Cortex.md')}`, {
      theme,
      device: DESKTOP,
    });
    await shoot(browser, base, `styleguide-${theme}-desktop`, '/design', { theme, device: DESKTOP });
  }
  await shoot(browser, base, 'befehlspalette-hell-desktop', '/', {
    theme: 'light',
    device: DESKTOP,
    before: async (page) => {
      await page.keyboard.press('ControlOrMeta+k');
      await page.getByRole('combobox').fill('ziel');
      await page.waitForTimeout(600);
    },
  });
  await shoot(browser, base, 'ki-dock-hell-handy', '/', {
    theme: 'light',
    device: MOBILE,
    before: async (page) => {
      await page.locator('nav[aria-label="Navigation"]').getByRole('button', { name: 'KI fragen' }).click();
      await page.waitForTimeout(600);
    },
  });
});

// Abnahme Phase 2 (Demo-Vault): neue Screens in hell und dunkel, Desktop und Handy.
test('Screenshots Phase 2', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-2');
  mkdirSync(out, { recursive: true });
  const pages: [string, string][] = [
    ['todos', '/todos'],
    ['projekte', '/projekte'],
    ['ziele', '/ziele'],
    ['uni', '/uni'],
    ['graph', '/brain?ansicht=graph'],
  ];
  await warmUp(
    browser,
    pages.map(([, url]) => url),
  );
  for (const theme of ['light', 'dark'] as const) {
    for (const [name, url] of pages) {
      for (const [device, opts] of [
        ['desktop', DESKTOP],
        ['handy', MOBILE],
      ] as const) {
        const context = await browser.newContext({ ...opts, baseURL: base });
        await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
        const page = await context.newPage();
        await page.goto(url);
        await page.locator('#inhalt').waitFor();
        await page.waitForTimeout(2200);
        await page.screenshot({ path: path.join(out, `${name}-${theme}-${device}.png`) });
        await context.close();
      }
    }
  }
});

// Abnahme Phase 3 (Demo-Vault mit erfundenem Kalender, GitHub im Testmodus).
test('Screenshots Phase 3', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-3');
  mkdirSync(out, { recursive: true });
  const pages: [string, string][] = [
    ['kalender-woche', '/kalender?datum=2026-11-11'],
    ['kalender-monat', '/kalender?datum=2026-11-11&ansicht=monat'],
    ['heute', '/'],
    ['projekte', '/projekte'],
  ];
  await warmUp(
    browser,
    pages.map(([, url]) => url),
  );
  for (const theme of ['light', 'dark'] as const) {
    for (const [name, url] of pages) {
      for (const [device, opts] of [
        ['desktop', DESKTOP],
        ['handy', MOBILE],
      ] as const) {
        const context = await browser.newContext({ ...opts, baseURL: base });
        await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
        const page = await context.newPage();
        await page.goto(url);
        await page.locator('#inhalt').waitFor();
        await page.waitForTimeout(2200);
        await page.screenshot({ path: path.join(out, `${name}-${theme}-${device}.png`) });
        await context.close();
      }
    }
  }
});
