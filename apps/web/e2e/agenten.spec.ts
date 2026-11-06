import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { warmUp } from './warmup';

// Agenten (Phase 6, erfundene Jobfinder-Daten): Agentenkarten, Job-Board aus jobs.db, Merken legt eine
// Bewerbungsnotiz an, Status ändert die Notiz, Ausblenden nur in Cortex, Berichte landen in outputs/agenten/.

const vault = () => process.env.CORTEX_E2E_VAULT!;
const file = (rel: string) => path.join(vault(), rel);
const lane = (page: Page, col: string) => page.getByTestId(`lane-${col}`);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await warmUp(browser, ['/agenten', '/']);
});

test('Agenten: Karten, Job-Board und Berichte im Vault', async ({ page }) => {
  await page.goto('/agenten');
  await expect(page.getByRole('heading', { level: 1, name: 'Agenten' })).toBeVisible();

  const jf = page.locator('[data-agent="jobfinder"]');
  await expect(jf).toContainText('2 neue Treffer von 100 bewerteten Stellen');
  await expect(jf).toContainText('Werkstudent Datenanalyse');
  await expect(page.locator('[data-agent="lagebild"]')).toContainText('Folge 7');

  // Neu: nur Treffer ab Score 7, sortiert; Score 5 erst mit „ab 5“
  const fresh = lane(page, 'new').getByTestId('job-card');
  await expect(fresh).toHaveCount(3);
  await expect(fresh.first()).toContainText('Werkstudent Datenanalyse');
  await expect(lane(page, 'new')).not.toContainText('IT-Support');
  await page.getByRole('button', { name: 'ab 5' }).click();
  await expect(lane(page, 'new')).toContainText('IT-Support Studentenjob');
  await page.getByRole('button', { name: 'ab 7' }).click();
  await expect(fresh).toHaveCount(3);

  // Bewerbungen aus dem Demo-Vault stehen in ihren Spalten
  await expect(lane(page, 'applied')).toContainText('Praktikum Strategie');

  // Berichte für den letzten Lauf jedes Agenten (eine Notiz je Lauf)
  await expect.poll(() => existsSync(file('outputs/agenten/jobfinder/2026-11-06.md'))).toBe(true);
  const report = readFileSync(file('outputs/agenten/jobfinder/2026-11-06.md'), 'utf8');
  expect(report).toMatch(/^---\ntyp: agentenbericht\nagent: jobfinder\n/);
  expect(report).toContain('Werkstudent Datenanalyse');
  await expect.poll(() => existsSync(file('outputs/agenten/lagebild/2026-11-05.md'))).toBe(true);
  await expect(jf.getByRole('link', { name: 'Bericht im Vault' })).toBeVisible();
});

test('Job-Board: Merken, Status ändern, Ausblenden', async ({ page }) => {
  await page.goto('/agenten');
  const card = lane(page, 'new').locator('[data-job]', { hasText: 'Praktikum Marketing Analytics' });
  await expect(card).toBeVisible();

  // Merken legt die Bewerbungsnotiz neben die vorhandenen (Jobs/) an
  await card.getByRole('button', { name: 'Merken' }).click();
  const saved = lane(page, 'saved').locator('[data-job]', { hasText: 'Praktikum Marketing Analytics' });
  await expect(saved).toBeVisible();
  await expect(lane(page, 'new')).not.toContainText('Praktikum Marketing Analytics');
  const note = file('Jobs/Praktikum Marketing Analytics – Muster Medien AG.md');
  await expect.poll(() => existsSync(note)).toBe(true);
  expect(readFileSync(note, 'utf8')).toMatch(
    /typ: bewerbung[\s\S]*status: gemerkt[\s\S]*url: "https:\/\/example\.com\/jobs\/marketing-praktikum"/,
  );

  // Status im Board ändern schreibt in die Notiz
  await saved.getByLabel('Status von Praktikum Marketing Analytics').selectOption('interview');
  await expect(lane(page, 'interview')).toContainText('Praktikum Marketing Analytics');
  await expect.poll(() => readFileSync(note, 'utf8')).toMatch(/status: gespräch/);

  // Ausblenden ändert nichts im Vault
  const junior = lane(page, 'new').locator('[data-job]', { hasText: 'Junior Controlling (Teilzeit)' });
  await junior.getByRole('button', { name: 'Junior Controlling (Teilzeit) ausblenden' }).click();
  await expect(lane(page, 'new')).not.toContainText('Junior Controlling (Teilzeit)');
  expect(existsSync(file('Jobs/Junior Controlling (Teilzeit) – Platzhalter Handel KG.md'))).toBe(false);

  // Starten (Testmodus, kein GitHub)
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-agent="jobfinder"]').getByRole('button', { name: 'Starten' }).click();
  await expect(page.locator('[data-agent="jobfinder"]').getByRole('status')).toContainText('Jobfinder gestartet');
});

test('Heute zeigt die echten Agentenergebnisse', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('[data-slot="card"]', { has: page.getByRole('heading', { name: 'Neue Agentenergebnisse' }) });
  await expect(card).toContainText('Jobfinder');
  await expect(card).toContainText('Werkstudent Datenanalyse');
  await expect(card).not.toContainText('Beispieldaten');
});
