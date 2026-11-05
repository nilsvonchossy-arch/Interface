# Übergabe an die nächste Claude-Code-Sitzung

Stand: 5. November 2026. Cortex läuft lokal auf dem Windows-PC des Nutzers (`C:\Users\nilsv\Code\Interface`) mit dem
echten Vault aus Dropbox.

## Stand

| Was | Wo | Status |
|---|---|---|
| Phase 0: Monorepo, Vault-Index, `/brain` live | `main` (PR #1) | fertig, Gate mit echtem Vault geprüft (5.11.) |
| Phase 1: Design System, App-Shell, Heute-Screen | PR #2 nach `phase-0`, PR #3 `phase-0` → `main` | fertig; PR #3 wartet auf Merge |
| Phase 2: Vault-Module | Branch `phase-2` | umgesetzt, Gate mit echtem Vault offen (siehe unten) |

- Gate Phase 0 mit echtem Vault: 497 Notizen, 489 ohne Typ, 0 Aufräumen; neue Notiz vom iPad kam live per SSE an.
- Nach Phase 2 (mit `.cortexignore`): 465 Notizen, 8 Projekte, 2 Kurse, 2 Tage, 1 Bewerbung, 305 Wissensnotizen,
  147 ohne Typ, 81 offene Aufgaben (45 aus der Aufgabentabelle), 5 unter „Aufräumen“, Graph mit 1440 Verbindungen.
- Checks (5.11.): typecheck, lint, 57 Vitest-Tests, 34 Playwright-Tests grün. Lighthouse (Handy, Produktions-Build):
  Demo-Vault alle Seiten 90–94; echter Vault Brain 89, Todos 88, Rest 90–94 (IDEEN.md M11).

## Der echte Vault

- Pfad: `C:/Users/nilsv/Dropbox/Apps/remotely-save/Mein Gehirn 4` (in `.env`). Das iPad gleicht per Obsidian-Plugin
  Remotely Save ab (beim Start und alle 5 Minuten, versteckte Dateien nicht). Am PC ist Obsidian auf denselben Ordner
  geöffnet. Der Ordner muss in Dropbox „offline verfügbar“ sein.
- Der Vault hat eigene Regeln in seiner `CLAUDE.md` (Claude-Chat pflegt ihn): `typ:` statt `type:`, Aufgaben als
  Tabelle in `planung/aufgaben.md`, Ziele in `me/ziele.md`, `raw/` nur lesen, `me/privat/` nie einlesen.
  Cortex übersetzt das, statt den Vault umzuschreiben (IDEEN.md, Abschnitt 8).
- `.cortexignore` im Vault (vom Nutzer freigegeben): `templates/`, `system/befehle/`, `me/privat/`.
- Echte Inhalte nie ins Repo, auch nicht in Screenshots. Prüf-Screenshots nur im Scratchpad.

## Entscheidungen des Nutzers (Kurzfassung, Details in IDEEN.md)

- M1–M6 ✅: `typ:` lesen; Projekte nur Titel und Status Pflicht; Ziele aus `me/ziele.md`; `.cortexignore`;
  Abhaken setzt die Status-Zelle der Tabelle auf `erledigt`; Konfliktschutz beim Schreiben.
- D10 ✅: Git-Historie in `.cortex-history/` außerhalb des Vaults, ohne Datei im Vault.
- Weiter gültig: Cortex auf dem PC, Zugang von iPad/Handy erst Phase 8 (A6), hell als Standard, `CORTEX_CLAUDE_KEY`.

## Noch offen

1. **Gate Phase 2 mit dem echten Vault:** Der Nutzer hakt in Cortex (`/todos`) eine echte, wirklich erledigte
   Aufgabe ab. Prüfen: Zeile in `planung/aufgaben.md` steht auf `erledigt`, `git --git-dir=.cortex-history/<…>.git log`
   zeigt „cortex: Aufgabe erledigt: …“, nach dem nächsten Remotely-Save-Sync steht es auch am iPad.
2. Vorschläge, die auf den Nutzer warten: M1-Anpassungen bestätigen, M7 (Global Business als `typ: kurs`), M8
   (Bewerbung/Tagesnotizen), D3 (Note erst nach Semesterende), D4, A7 (Schutz-Hook).
3. Ideen für später: M9 (Abhaken in der Notizansicht), M10 (Schnelleingabe als neue Zeile der Aufgabentabelle).
4. PR #3 mergen, danach `phase-2` als PR nach `main`.

## Hinweise für die Arbeit auf diesem PC

- Installieren: `pnpm install --ignore-scripts` und `pnpm rebuild esbuild sharp unrs-resolver` (better-sqlite3 hat
  das Windows-Paket schon, node-gyp würde sonst Python verlangen). pnpm genau 10.28.0.
- `git config core.autocrlf false` ist im Repo gesetzt. Git-Autor lokal `Claude <noreply@anthropic.com>`.
- `pnpm e2e` startet einen eigenen Dev-Server mit eigenem Build-Ordner `.next-e2e`, `pnpm dev` darf weiterlaufen.
  Lädt der Dev-Server Seiten in einer Schleife neu („HMR hash mismatch“): beenden, `apps/web/.next` löschen, neu
  starten. Das passierte am 5.11. dreimal, Ursache war ein zweiter Next-Prozess im selben `.next`.
- Der Dev-Server hält den Vault-Dienst in `globalThis`; ändert sich dessen Schnittstelle, `SERVICE_VERSION` in
  `apps/web/src/lib/vault.ts` erhöhen (Parser-Änderungen erkennt er über `PARSER_VERSION`).
- Das eingebaute Browserfenster der Desktop-App zeigt im versteckten Zustand keine Einblend-Animation: zum Ansehen
  Playwright-Screenshots nehmen.
