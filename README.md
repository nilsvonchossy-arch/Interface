# Cortex

Persönliches Betriebssystem im Browser: Der Obsidian-Vault ist das Gedächtnis, eine KI sieht, was du
siehst, und zeigt dir per Text oder Stimme Charts, Bilder und Videos.

- Bauplan: [docs/PLAN.md](docs/PLAN.md)
- Vorschläge und Ideen: [docs/IDEEN.md](docs/IDEEN.md)
- Design (Look, Sidebar, Bewegung): [docs/DESIGN.md](docs/DESIGN.md)
- Regeln für Claude Code: [CLAUDE.md](CLAUDE.md)

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Fundament: Monorepo, Vault-Index, `/brain` live | ✅ umgesetzt, Gate-Test grün |
| 1 | Design System und App-Shell: Tokens, Komponenten, Styleguide `/design`, Sidebar, KI-Dock (Platzhalter), Befehlspalette, Heute-Screen mit Beispieldaten; Look und Bewegung nach der Design-Vorlage ([docs/DESIGN.md](docs/DESIGN.md)) | ✅ umgesetzt, Gate geprüft (Screenshots in [docs/screens/design-v18](docs/screens/design-v18), axe ohne Fehler, Lighthouse 90–93) |
| 2 | Vault-Module: eigene Typwerte (`typ:`), Aufgabentabellen, Screens Projekte, Todos, Ziele, Uni, Brain-Graph, Abhaken mit `writeNote()` und Git-Historie | ✅ umgesetzt, Gate mit dem echten Vault geprüft (5.11.: Abhaken schreibt die Tabelle und committet) |
| 3 | Kalender und GitHub: Kalender-Screen (Woche, Monat) aus der .ics des Vaults und Fristen, Heute mit echten Terminen und Aufgaben, Projektkarten mit Commits und Issues | ✅ umgesetzt, Gate vom Nutzer abgenommen (5.11.) |
| 4–8 | KI-Kern, Visualisierungen, Agenten, Stimme, Betrieb | offen |

## Starten

Voraussetzungen: Node 22.22 oder neuer, pnpm 10. Auf Windows Schritt für Schritt: [docs/EINRICHTUNG-WINDOWS.md](docs/EINRICHTUNG-WINDOWS.md).

```bash
pnpm install
cp .env.example .env      # optional: VAULT_PATH auf deinen Vault setzen
pnpm dev                  # http://localhost:3000
```

Ohne `VAULT_PATH` zeigt Cortex den erfundenen Demo-Vault. Mit eigenem Vault: Pfad in `.env` eintragen,
`pnpm dev` neu starten. Cortex liest den Vault und schreibt nur, wenn du etwas tust (z. B. eine Aufgabe abhakst),
immer über `writeNote()`: geprüft, atomar, mit Git-Commit `cortex: …`. Die Git-Historie liegt in `.cortex-history/`
außerhalb des Vaults (nicht löschen). Der Index liegt in `.cortex/` und lässt sich jederzeit löschen.

Kurz ausprobieren: `Strg+K` (Mac: `⌘K`) öffnet die Befehlspalette, `Strg+J` den KI-Dock, `G` dann `B` springt
ins Brain. Im Brain erscheint eine in Obsidian geänderte Notiz ohne Neuladen.

## Befehle

| Befehl | Zweck |
|---|---|
| `pnpm cortex` | Alltag: baut und startet Cortex stabil im Produktionsmodus (`--start` ohne neu zu bauen) |
| `pnpm dev` | Entwicklungsserver |
| `pnpm test` | Vitest: Parser, Index, Watcher, Aufgabentabellen, Schreiben mit Git |
| `pnpm e2e` | Playwright auf einer Kopie des Demo-Vaults: Live-Liste, Befehlspalette, KI-Dock, Hell/Dunkel, Abhaken mit Commit, Phase-2-Screens, axe-Prüfung (einmalig `pnpm --filter @cortex/web exec playwright install chromium`) |
| `pnpm screens` | Abnahme-Screenshots nach `docs/screens/` (hell/dunkel, Desktop/Handy) |
| `pnpm --filter @cortex/web lighthouse` | Lighthouse für Heute, Brain, Styleguide; vorher `pnpm build && pnpm start` |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | TypeScript, ESLint, Prettier |
| `pnpm build` | Produktions-Build |

## Struktur

```
apps/web/         Next.js: Screens, App-Shell, Design System, API-Routen, E2E-Tests
packages/vault/   Parser, Index (SQLite/FTS5), Watcher, Sichten, writeNote() mit Git-Historie
demo-vault/       erfundene Beispieldaten
docs/             Plan, Ideen, Abnahme-Screenshots
.claude/          Slash-Commands /phase und /gate
```
