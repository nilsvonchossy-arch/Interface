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

// Abnahme Phase 4 (gespielte KI, CORTEX_AI=mock): KI-Dock mit Antwort, Werkzeug-Chips und Bestätigungs-Chip.
test('Screenshots Phase 4', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-4');
  mkdirSync(out, { recursive: true });
  await warmUp(browser, ['/']);

  // Ein Gespräch anlegen, das alle Screenshots zeigen (der Dock lädt das letzte Gespräch).
  const setup = await browser.newPage({ baseURL: base, viewport: DESKTOP.viewport });
  await setup.goto('/');
  const dock = setup.getByTestId('ki-dock');
  await setup.getByTestId('chat-log').and(setup.locator('[data-loaded="true"]')).waitFor();
  const fresh = dock.getByRole('button', { name: 'Neues Gespräch' });
  if (await fresh.isVisible()) await fresh.click();
  for (const q of ['Was steht diese Woche an?', 'Neue Aufgabe: Gießkanne für das Hochbeet kaufen']) {
    await dock.getByLabel('Frage an Cortex').fill(q);
    await dock.getByLabel('Frage an Cortex').press('Enter');
    await dock.getByRole('button', { name: 'Senden' }).waitFor();
  }
  await setup.close();

  for (const theme of ['light', 'dark'] as const) {
    for (const [device, opts] of [
      ['desktop', DESKTOP],
      ['handy', MOBILE],
    ] as const) {
      const context = await browser.newContext({ ...opts, baseURL: base });
      await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
      const page = await context.newPage();
      await page.goto('/');
      await page.locator('#inhalt').waitFor();
      await page.waitForTimeout(2200);
      if (device === 'handy') {
        await page.locator('nav[aria-label="Navigation"]').getByRole('button', { name: 'KI fragen' }).click();
        await page.waitForTimeout(800);
      }
      await page.screenshot({ path: path.join(out, `ki-dock-${theme}-${device}.png`) });
      await context.close();
    }
  }
});

// Abnahme Nachfragen (Demo-Vault): Karte „Das Gehirn fragt nach“ in Uni und Todos.
test('Screenshots Nachfragen', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/nachfragen');
  mkdirSync(out, { recursive: true });
  const pages: [string, string][] = [
    ['uni', '/uni'],
    ['todos', '/todos'],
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

// Abnahme Phase 5 (gespielte KI, erfundene Kurse): Bühne mit DAX-Chart, Märkte, Heute mit angepinnter Karte.
test('Screenshots Phase 5', async ({ browser, baseURL }) => {
  test.setTimeout(400_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-5');
  mkdirSync(out, { recursive: true });
  await warmUp(browser, ['/', '/maerkte']);

  // Einmal anpinnen, damit Heute eine Karte zeigt
  const setup = await browser.newPage({ baseURL: base, viewport: DESKTOP.viewport });
  await setup.goto('/');
  await setup.locator('[data-testid="chat-log"][data-loaded="true"]').waitFor();
  const dock = setup.getByTestId('ki-dock');
  await dock.getByLabel('Frage an Cortex').fill('Wie steht der DAX?');
  await dock.getByLabel('Frage an Cortex').press('Enter');
  const card = setup.getByTestId('stage').getByTestId('visual').first();
  await card.getByRole('button', { name: 'Anpinnen' }).click();
  await card.getByRole('button', { name: 'Angepinnt' }).waitFor();
  await setup.close();

  for (const theme of ['light', 'dark'] as const) {
    for (const [device, opts] of [
      ['desktop', DESKTOP],
      ['handy', MOBILE],
    ] as const) {
      const context = await browser.newContext({ ...opts, baseURL: base });
      await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
      const page = await context.newPage();

      // Bühne: auf dem Handy über das KI-Blatt
      await page.goto('/');
      await page.locator('#inhalt').waitFor();
      await page.waitForTimeout(1500);
      if (device === 'handy') {
        await page.locator('nav[aria-label="Navigation"]').getByRole('button', { name: 'KI fragen' }).click();
        await page.waitForTimeout(600);
      }
      const input = page.getByLabel('Frage an Cortex').last();
      await input.fill('Wie steht der DAX?');
      await input.press('Enter');
      await page
        .locator('[data-testid="stage"][data-variant="' + (device === 'handy' ? 'sheet' : 'main') + '"]')
        .getByRole('img')
        .first()
        .waitFor();
      await page.waitForTimeout(1600);
      await page.screenshot({ path: path.join(out, `buehne-${theme}-${device}.png`) });

      await page.goto('/maerkte');
      await page.getByTestId('market-chart').getByRole('img').waitFor();
      await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(out, `maerkte-${theme}-${device}.png`) });

      await page.goto('/');
      await page.getByTestId('pinned').getByRole('img').waitFor();
      await page.getByTestId('pinned').scrollIntoViewIfNeeded();
      await page.waitForTimeout(1600);
      await page.screenshot({ path: path.join(out, `heute-angepinnt-${theme}-${device}.png`) });
      await context.close();
    }
  }
});

// Abnahme Phase 6, Lagebild (erfundene Testfolge): Bereich mit Player-Vorschau, Fokus-Meldung, Nachfrage im Dock.
test('Screenshots Phase 6 Lagebild', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-6');
  mkdirSync(out, { recursive: true });
  await warmUp(browser, ['/lagebild']);
  for (const theme of ['light', 'dark'] as const) {
    for (const [device, opts] of [
      ['desktop', DESKTOP],
      ['handy', MOBILE],
    ] as const) {
      const context = await browser.newContext({ ...opts, baseURL: base });
      await context.addInitScript((t) => {
        localStorage.setItem('cortex-theme', t);
        // Player stumm und etwas schneller (Testhaken der Lagebild-App)
        localStorage.setItem('lagebild.settings', JSON.stringify({ speak: false, music: false, rate: 1, systemVoice: '' }));
        (window as unknown as { __lagebildSpeed?: number }).__lagebildSpeed = 2;
      }, theme);
      const page = await context.newPage();
      await page.goto('/lagebild');
      await page.locator('#inhalt').waitFor();
      await page.locator('[data-testid="lagebild-stage"][data-ready="true"]').waitFor();
      await page.waitForTimeout(2600);
      await page.screenshot({ path: path.join(out, `lagebild-${theme}-${device}.png`) });
      // Folge läuft: Globus fliegt hin, Karte, Zahl am Pin und Erklär-Grafik
      const stage = page.getByTestId('lagebild-stage');
      await stage.getByRole('button', { name: 'Folge abspielen' }).click();
      await stage.locator('#viz .vz-tl, #viz .vz-acts').first().waitFor({ timeout: 40_000 });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(out, `lagebild-folge-${theme}-${device}.png`) });
      await stage.getByRole('button', { name: 'Pausieren' }).click();
      if (device === 'desktop') {
        await page.locator('[data-story="nordland"]').scrollIntoViewIfNeeded();
        await page.locator('[data-story="nordland"]').getByRole('button', { name: 'Nachfragen' }).click();
        await page.getByTestId('ki-dock').getByLabel('Frage an Cortex').press('Enter');
        await page.getByTestId('ki-dock').getByTestId('chat-answer').last().getByText('Quellen:').waitFor();
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(out, `lagebild-nachfrage-${theme}-${device}.png`) });
      }
      await context.close();
    }
  }
});

// Abnahme Phase 6, Agenten (erfundene Jobfinder-Daten): Agentenkarten und Job-Board, Antwort zu Jobs im Dock.
test('Screenshots Phase 6 Agenten', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-6');
  mkdirSync(out, { recursive: true });
  await warmUp(browser, ['/agenten']);
  for (const theme of ['light', 'dark'] as const) {
    for (const [device, opts] of [
      ['desktop', DESKTOP],
      ['handy', MOBILE],
    ] as const) {
      const context = await browser.newContext({ ...opts, baseURL: base });
      await context.addInitScript((t) => localStorage.setItem('cortex-theme', t), theme);
      const page = await context.newPage();
      await page.goto('/agenten');
      await page.getByTestId('job-board').waitFor();
      await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(out, `agenten-${theme}-${device}.png`) });
      if (device === 'desktop') {
        await page.getByTestId('job-board').scrollIntoViewIfNeeded();
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(out, `agenten-board-${theme}-${device}.png`) });
        const input = page.getByTestId('ki-dock').getByLabel('Frage an Cortex');
        await input.fill('Welche neuen Jobs hat der Jobfinder?');
        await input.press('Enter');
        await page.getByTestId('ki-dock').getByTestId('chat-answer').last().getByText('Neue Treffer vom Jobfinder').waitFor();
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(out, `agenten-chat-${theme}-${device}.png`) });
      }
      await context.close();
    }
  }
});

// Abnahme Phase 7, Stimme (gespielte Stimme und KI): Einstellungen, Zuhören mit Zwischentext, Vorlesen mit Latenz-Anzeige.
test('Screenshots Phase 7 Stimme', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const base = baseURL!;
  const out = path.resolve(import.meta.dirname, '../../../docs/screens/phase-7');
  mkdirSync(out, { recursive: true });
  await warmUp(browser, ['/']);
  for (const theme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ ...DESKTOP, baseURL: base });
    await context.addInitScript((t) => {
      localStorage.setItem('cortex-theme', t);
      localStorage.setItem('cortex-voice-provider', 'fake');
      localStorage.setItem('cortex-voice', JSON.stringify({ debug: true, rate: 1.05, voiceId: null }));
    }, theme);
    const page = await context.newPage();
    await page.goto('/');
    const dock = page.getByTestId('ki-dock');
    await dock.getByTestId('chat-log').and(page.locator('[data-loaded="true"]')).waitFor();
    const fresh = dock.getByRole('button', { name: 'Neues Gespräch' });
    if (await fresh.isVisible()) await fresh.click();
    await dock.getByRole('button', { name: 'Stimme einstellen' }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, `stimme-einstellungen-${theme}-desktop.png`) });
    await dock.getByRole('button', { name: 'Einstellungen schließen' }).click();
    await dock.getByTestId('voice-mic').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__cortexVoice?.listening() === true);
    await page.evaluate(() => window.__cortexVoice!.hear('Was steht diese Woche'));
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, `stimme-zuhoeren-${theme}-desktop.png`) });
    await page.evaluate(() => {
      window.__cortexVoice!.msPerWord = 600;
      window.__cortexVoice!.say('Was steht diese Woche an?');
    });
    await dock.getByTestId('voice-status').and(page.locator('[data-status="speaking"]')).waitFor();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, `stimme-spricht-${theme}-desktop.png`) });
    await context.close();
  }
});
