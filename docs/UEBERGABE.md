# Übergabe an die nächste Claude-Code-Sitzung

Stand: 5. November 2026. Cortex läuft lokal auf dem Windows-PC des Nutzers (`C:\Users\nilsv\Code\Interface`) mit dem
echten Vault aus Dropbox.

## Stand

| Was | Wo | Status |
|---|---|---|
| Phase 0: Monorepo, Vault-Index, `/brain` live | `main` (PR #1) | fertig, Gate mit echtem Vault geprüft (5.11.) |
| Phase 1: Design System, App-Shell, Heute-Screen | PR #2 nach `phase-0`, PR #3 `phase-0` → `main` | fertig; PR #3 wartet auf Merge |
| Phase 2: Vault-Module | Branch `phase-2` | fertig, Gate mit echtem Vault geprüft (5.11.) |

- Gate Phase 0 mit echtem Vault: 497 Notizen, 489 ohne Typ, 0 Aufräumen; neue Notiz vom iPad kam live per SSE an.
- Nach Phase 2 (mit `.cortexignore`): 465 Notizen, 8 Projekte, 2 Kurse, 2 Tage, 1 Bewerbung, 305 Wissensnotizen,
  147 ohne Typ, 81 offene Aufgaben (45 aus der Aufgabentabelle), 5 unter „Aufräumen“, Graph mit 1440 Verbindungen.
- Gate Phase 2 (5.11.): Der Nutzer hat in `/todos` drei Aufgaben abgehakt. In `planung/aufgaben.md` änderte sich
  genau die Status-Zelle dieser drei Zeilen; je ein Commit „cortex: Aufgabe erledigt: …“ in `.cortex-history/`,
  davor „Stand vor Änderung“. Im Vault entstand keine `.git`-Datei.
- Danach auf Wunsch (M7): Global Business 1516 per `PATCH /api/notes/…` auf `typ: kurs` gesetzt (mit Commit).
- Checks (5.11.): typecheck, lint, 62 Vitest-Tests, 34 Playwright-Tests grün. Lighthouse (Handy, Produktions-Build):
  Demo-Vault alle Seiten 90–94; echter Vault Heute 91, Brain 87, Design 89, Todos 89, Projekte 93, Ziele 94, Uni 94
  (IDEEN.md M11, M12). Messen nur bei beendetem `pnpm dev`, sonst sinken die Werte stark.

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

- M1–M7 ✅: `typ:` lesen (Notizen ohne `typ` bleiben „Ohne Typ“, eigene Typen ohne Tag-/Link-Prüfung); Projekte nur
  Titel und Status Pflicht; Ziele aus `me/ziele.md`; `.cortexignore`; Abhaken setzt die Status-Zelle auf
  `erledigt`; Konfliktschutz beim Schreiben; Global Business als Kurs. M11 ✅: Intro verzögert Karteninhalt nicht.
- D10 ✅: Git-Historie in `.cortex-history/` außerhalb des Vaults, ohne Datei im Vault.
- Weiter gültig: Cortex auf dem PC, Zugang von iPad/Handy erst Phase 8 (A6), hell als Standard, `CORTEX_CLAUDE_KEY`.

## Noch offen

1. Vorschläge, die auf den Nutzer warten: M8 (Bewerbung/Tagesnotizen), M12 (JavaScript verkleinern), D3 (Note erst
   nach Semesterende), D4, A7 (Schutz-Hook).
2. Ideen für später: M9 (Abhaken in der Notizansicht), M10 (Schnelleingabe als neue Zeile der Aufgabentabelle).
3. Vault-Regel „pro Arbeitsauftrag ein Eintrag in `wiki/log/JJJJ-MM-TT.md`“: Cortex schreibt bisher keinen Log-Eintrag
   (die Historie steht in `.cortex-history/`). Mit dem Nutzer klären, ob Cortex das übernehmen soll.
4. PR #3 mergen, dann den Phase-2-PR. Nächste Phase: 3 (Kalender und GitHub) mit `/phase 3`.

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
