import { expect, test } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Gate von Phase 0: /brain zeigt alle Notizen, Änderungen im Vault erscheinen ohne Neuladen.

const vault = () => process.env.CORTEX_E2E_VAULT!;

test('listet den Vault und blendet .cortexignore aus', async ({ page }) => {
  await page.goto('/brain');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');
  const list = page.getByTestId('note-list');
  await expect(list.locator('[data-path="Projekte/Cortex.md"]')).toBeVisible();
  await expect(list.locator('[data-path^="Privat/"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Aufräumen/ }).first()).toBeVisible();
});

test('zeigt neue, geänderte und gelöschte Notizen live', async ({ page }) => {
  await page.goto('/brain');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-state', 'live');

  // Seite darf nicht neu geladen werden: Marker im Fenster muss erhalten bleiben.
  await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 42));

  const rel = '00 Inbox/Live-Test.md';
  const abs = path.join(vault(), rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, '# Live aus Obsidian\nGeschrieben vom Test. #e2e\n- [ ] Prüfen 📅 2026-11-05');

  const row = page.locator(`[data-path="${rel}"]`);
  await expect(row).toBeVisible();
  await expect(row).toContainText('Live aus Obsidian');

  writeFileSync(abs, '# Umbenannt in Obsidian\nNeuer Text.');
  await expect(row).toContainText('Umbenannt in Obsidian');

  rmSync(abs);
  await expect(row).toHaveCount(0);

  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(42);
});

test('sucht im Volltext und öffnet die Detailansicht', async ({ page }) => {
  await page.goto('/brain');
  await page.getByLabel('Im Vault suchen').fill('zettel');
  const hit = page.locator('[data-path="Wissen/Konzepte/Zettelkasten.md"]');
  await expect(hit).toBeVisible();
  await expect(hit.locator('mark').first()).toBeVisible();
  await hit.click();
  const detail = page.getByTestId('note-detail');
  await expect(detail.getByRole('heading', { level: 1 })).toHaveText('Zettelkasten');
  await expect(detail.getByText('Backlinks')).toBeVisible();
});
