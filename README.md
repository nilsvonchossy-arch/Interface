# Cortex

Persönliches Betriebssystem im Browser: Der Obsidian-Vault ist das Gedächtnis, eine KI sieht, was du
siehst, und zeigt dir per Text oder Stimme Charts, Bilder und Videos.

- Bauplan: [docs/PLAN.md](docs/PLAN.md)
- Vorschläge und Ideen: [docs/IDEEN.md](docs/IDEEN.md)
- Regeln für Claude Code: [CLAUDE.md](CLAUDE.md)

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 0 | Fundament: Monorepo, Vault-Index, `/brain` live | ✅ umgesetzt, Gate-Test grün |
| 1 | Design System und App-Shell | offen |
| 2–8 | Vault-Module, Kalender und GitHub, KI-Kern, Visualisierungen, Agenten, Stimme, Betrieb | offen |

## Starten

Voraussetzungen: Node 22.22 oder neuer, pnpm 10 (`corepack enable`).

```bash
pnpm install
cp .env.example .env      # optional: VAULT_PATH auf deinen Vault setzen
pnpm dev                  # http://localhost:3000/brain
```

Ohne `VAULT_PATH` zeigt Cortex den erfundenen Demo-Vault. Mit eigenem Vault: Pfad in `.env` eintragen,
`pnpm dev` neu starten. Cortex liest nur und ändert keine Datei im Vault. Der Index liegt in `.cortex/`
und lässt sich jederzeit löschen.

Probe fürs Gate von Phase 0: `/brain` öffnen, in Obsidian eine Notiz ändern oder anlegen, sie erscheint
ohne Neuladen in der Liste (kurzes Aufleuchten).

## Befehle

| Befehl | Zweck |
|---|---|
| `pnpm dev` | Entwicklungsserver |
| `pnpm test` | Vitest: Parser, Index, Watcher |
| `pnpm e2e` | Playwright: Gate von Phase 0 auf einer Kopie des Demo-Vaults (einmalig `pnpm --filter @cortex/web exec playwright install chromium`) |
| `pnpm typecheck` / `pnpm lint` | TypeScript und ESLint |
| `pnpm build` | Produktions-Build |

## Struktur

```
apps/web/         Next.js: /brain, API-Routen, E2E-Tests
packages/vault/   Parser, Index (SQLite/FTS5), Watcher
demo-vault/       erfundene Beispieldaten
docs/             Plan und Ideen
.claude/          Slash-Commands /phase und /gate
```
