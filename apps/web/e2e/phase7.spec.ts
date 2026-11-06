import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { warmUp } from './warmup';

// Gate von Phase 7 (gespielte Stimme und gespielte KI): Frage sprechen, Antwort wird Satz für Satz vorgelesen,
// Unterbrechen stoppt sofort, Visuals erscheinen währenddessen, die Latenz bis zur ersten Silbe wird gemessen.
// Echte Mikrofone gibt es im Testbrowser nicht: Die Teststimme (localStorage „cortex-voice-provider“) ersetzt
// Erkennung und Vorlesen hinter denselben Schnittstellen.

const dock = (page: Page) => page.getByTestId('ki-dock');
const mic = (page: Page) => dock(page).getByTestId('voice-mic');
/** Funktion mit der Teststimme im Browser ausführen (ohne Variablen von außen) */
const voice = <T>(page: Page, fn: (v: NonNullable<Window['__cortexVoice']>) => T) =>
  page.evaluate(`(${fn.toString()})(window.__cortexVoice)`) as Promise<T>;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/']);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('cortex-voice-provider', 'fake');
    localStorage.removeItem('cortex-voice');
  });
  await page.goto('/');
  await expect(dock(page).getByTestId('chat-log')).toHaveAttribute('data-loaded', 'true');
  const fresh = dock(page).getByRole('button', { name: 'Neues Gespräch' });
  if (await fresh.isVisible()) await fresh.click();
});

/** Antippen per Tastatur und warten, bis Cortex zuhört (lädt die Steuerung beim ersten Mal) */
async function tap(page: Page) {
  await mic(page).focus();
  await page.keyboard.press('Enter');
  await expect(mic(page)).toHaveAttribute('data-status', 'listening');
  await expect.poll(() => page.evaluate(() => window.__cortexVoice?.listening() ?? false)).toBe(true);
}

test('Gate: gesprochene Frage wird beantwortet und Satz für Satz vorgelesen, mit Latenz-Anzeige', async ({ page }) => {
  // Latenz-Anzeige in den Stimm-Einstellungen einschalten
  await dock(page).getByRole('button', { name: 'Stimme einstellen' }).click();
  const settings = dock(page).getByTestId('voice-settings');
  await expect(settings.getByLabel('Vorlesestimme')).toContainText('Teststimme (Gerät)');
  await expect(settings.getByLabel('Vorlesestimme')).toContainText('Teststimme Online · de-DE · online');
  await settings.getByLabel('Latenz anzeigen (Zeit bis zur ersten Silbe)').check();
  await settings.getByRole('button', { name: 'Einstellungen schließen' }).click();
  await expect(page.getByTestId('voice-debug')).toContainText('Noch keine gesprochene Frage');

  await tap(page);
  await voice(page, (v) => v.hear('Was steht diese'));
  await expect(dock(page).getByLabel('Frage an Cortex')).toHaveValue('Was steht diese');
  await voice(page, (v) => v.say('Was steht diese Woche an?'));

  await expect(dock(page).getByTestId('chat-log')).toContainText('Was steht diese Woche an?');
  await expect(dock(page).getByTestId('chat-answer').last()).toContainText('Lernblock');
  await expect.poll(() => voice(page, (v) => v.spoken.length)).toBeGreaterThan(1);
  const spoken = await voice(page, (v) => v.spoken);
  // Vorgelesen wird Text, kein Markdown und keine Wikilinks
  expect(spoken.join(' ')).not.toMatch(/\[\[|\]\]|\*\*|(^|\s)- /);

  const trace = page.getByTestId('voice-trace').first();
  await expect(trace).toContainText('Was steht diese Woche an?');
  await expect(trace).toContainText('Stimme startet');
  await expect(trace).toHaveAttribute('data-ok', 'true');
  await expect(mic(page)).toHaveAttribute('data-status', 'idle', { timeout: 15_000 });
});

test('Push-to-talk: halten hört zu, Loslassen schickt ab', async ({ page }) => {
  // Steuerung vorladen (Zeigen auf das Mikrofon)
  await mic(page).hover();
  const box = (await mic(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(mic(page)).toHaveAttribute('data-status', 'listening');
  await expect.poll(() => page.evaluate(() => window.__cortexVoice?.listening() ?? false)).toBe(true);
  await voice(page, (v) => v.say('Welche Projekte'));
  await page.waitForTimeout(450);
  // Noch gehalten: hört weiter
  await expect(mic(page)).toHaveAttribute('data-status', 'listening');
  await voice(page, (v) => v.say('sind aktiv?'));
  await page.mouse.up();
  await expect(dock(page).getByTestId('chat-log')).toContainText('Welche Projekte sind aktiv?');
});

test('Unterbrechen: Esc stoppt Vorlesen und Antwort sofort', async ({ page }) => {
  await tap(page);
  await voice(page, (v) => {
    v.msPerWord = 400;
    v.say('Was steht diese Woche an?');
  });
  await expect(dock(page).getByTestId('voice-status')).toHaveAttribute('data-status', 'speaking');
  const before = await voice(page, (v) => v.spoken.length);
  await page.keyboard.press('Escape');
  await expect(mic(page)).toHaveAttribute('data-status', 'idle');
  expect(await voice(page, (v) => v.queue())).toBe(0);
  await page.waitForTimeout(800);
  expect(await voice(page, (v) => v.spoken.length)).toBe(before);
});

test('Freisprechen: Chart erscheint, während Cortex spricht; Dazwischenreden unterbricht, Echo nicht', async ({ page }) => {
  await dock(page).getByTestId('voice-handsfree').click();
  await expect(dock(page).getByTestId('voice-handsfree')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.__cortexVoice?.listening() ?? false)).toBe(true);
  await voice(page, (v) => {
    v.msPerWord = 500;
    v.say('Wie steht der DAX?');
  });

  // Während des Vorlesens steht der Chart auf der Bühne
  await expect(dock(page).getByTestId('voice-status')).toHaveAttribute('data-status', 'speaking');
  await expect(page.getByTestId('stage').getByTestId('visual').filter({ hasText: 'DAX' })).toBeVisible();
  await expect(dock(page).getByTestId('voice-status')).toHaveAttribute('data-status', 'speaking');

  // Echo der eigenen Stimme unterbricht nicht
  const first = (await voice(page, (v) => v.spoken[0]))!;
  await voice(page, (v) => v.hear('auf der Bühne'));
  expect(first.toLowerCase()).toContain('bühne');
  await expect(dock(page).getByTestId('voice-status')).toHaveAttribute('data-status', 'speaking');

  // Dazwischenreden: Vorlesen endet, das Gesagte ist die nächste Frage
  await voice(page, (v) => v.hear('Moment, wie steht'));
  await expect(dock(page).getByTestId('voice-status')).toHaveAttribute('data-status', 'listening');
  expect(await voice(page, (v) => v.queue())).toBe(0);
  await voice(page, (v) => {
    v.msPerWord = 40;
    v.say('Moment, wie steht Gold?');
  });
  await expect(dock(page).getByTestId('chat-log')).toContainText('Moment, wie steht Gold?');
  await expect(page.getByTestId('stage').getByTestId('visual').filter({ hasText: 'Gold' })).toBeVisible();

  // Freisprechen aus: hört nicht mehr zu
  await dock(page).getByTestId('voice-handsfree').click();
  await expect.poll(() => page.evaluate(() => window.__cortexVoice?.listening() ?? false)).toBe(false);
});

test('Stimme: Einstellungen und Zuhören ohne axe-Fehler', async ({ page }) => {
  await dock(page).getByRole('button', { name: 'Stimme einstellen' }).click();
  await expect(dock(page).getByTestId('voice-settings')).toBeVisible();
  await tap(page);
  await voice(page, (v) => v.hear('Hallo'));
  const res = await new AxeBuilder({ page })
    .include('[data-testid="ki-dock"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
