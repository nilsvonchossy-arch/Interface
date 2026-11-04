import type { Browser } from '@playwright/test';

// Im Entwicklungsmodus kompiliert Next jede Seite beim ersten Aufruf und lädt sie dabei neu.
// Einmal vorab aufrufen, damit Prüfungen nicht mitten in diesen Neustart fallen.
export async function warmUp(browser: Browser, paths: string[]): Promise<void> {
  const page = await browser.newPage();
  for (const path of paths) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await page.goto(path, { waitUntil: 'load' });
        await page.locator('#inhalt').waitFor();
        await page.waitForTimeout(1500);
        break;
      } catch {
        await page.waitForTimeout(1000);
      }
    }
  }
  await page.close();
}
