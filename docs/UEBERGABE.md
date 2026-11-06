# Übergabe an die nächste Claude-Code-Sitzung

Stand: 6. November 2026. Cortex läuft lokal auf dem Windows-PC des Nutzers (`C:\Users\nilsv\Code\Interface`) mit dem
echten Vault aus Dropbox.

## Stand

| Was | Wo | Status |
|---|---|---|
| Phase 0: Monorepo, Vault-Index, `/brain` live | `main` (PR #1) | fertig, Gate mit echtem Vault geprüft (5.11.) |
| Phase 1: Design System, App-Shell, Heute-Screen | PR #2 nach `phase-0`, PR #3 `phase-0` → `main` | fertig; PR #3 wartet auf Merge |
| Phase 2: Vault-Module | PR #4 (`phase-2` → `main`) | fertig, Gate mit echtem Vault geprüft (5.11.) |
| Phase 3: Kalender und GitHub | PR #5 (`phase-3` → `phase-2`) | fertig, Gate vom Nutzer abgenommen (5.11.) |
| Nachfragen (Idee des Nutzers) | PR #7 (`nachfragen` → `phase-4`) | fertig |
| Phase 5: Live-Visualisierungen | Branch `phase-5` (PR → `nachfragen`) | gebaut, Gate mit gespielter KI bestanden, Yahoo echt getestet |
| Phase 4: KI-Kern mit Text | PR #6 (`phase-4` → `phase-3`) | gebaut und mit gespielter KI getestet; echter Test braucht `CORTEX_CLAUDE_KEY` |
| Phase 6: Agenten (Lagebild, Jobfinder) | Branch `phase-6` (PR → `phase-5`) | gebaut, mit Testdaten geprüft; jobs.db echt gelesen (370 Jobs) |
| Phase 7: Stimme, Stufe 1 | Branch `phase-7` (PR → `phase-6`) | gebaut, mit gespielter Stimme und Test-KI geprüft; echte Abnahme am Ende mit Schlüssel |
| Lagebild-Player in Cortex | Branch `lagebild-app` (PR → `phase-7`) | Player aus dem Lagebild-Repo nach `apps/web/src/lagebild-app/` übernommen, kein iframe mehr (IDEEN.md LB10) |
| Lagebild verbessern (eigenes Repo) | [Lagebild#1](https://github.com/nilsvonchossy-arch/Lagebild/pull/1) | offen, Checks grün; tägliche Folgen erst mit Secret im Lagebild-Repo |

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

## Phase 3 (5.11.)

- Kalender: neueste `.ics` aus `outputs/kalender/` (derzeit `2026-10-19-14/Mein-Gehirn-Kalender-WS2026.ics`,
  Stand 20.10., 430 Termine bis 31.01.2027) plus Fristen aus Aufgaben und Kursen. Kein Google OAuth (K1).
- GitHub über die `gh`-Anmeldung; P0005 hat jetzt `repo: nilsvonchossy-arch/Interface` (Commit in der Historie).
- Gate selbst prüfen: `/kalender` zeigt diese Woche mit deinen Terminen, `/` (Heute) die Termine von heute und den
  nächsten Termin, `/projekte` bei P0005 den letzten Commit und die offenen Issues.

## Phase 4 (5.11.)

- Checks: typecheck, lint, 96 Vitest-Tests (68 Vault, 28 KI), 47 Playwright-Tests grün, axe im Dock hell und dunkel
  ohne Fehler. Lighthouse (Handy, Produktions-Build, Demo-Vault): 89–94, Einzelwerte schwanken um die 90 (M12).
  Das Gespräch lädt erst, wenn der Dock sichtbar ist, und im Leerlauf (vorher Brain 87, Todos 88).

- Entscheidungen (IDEEN.md, Abschnitt 10): Sonnet 5.5 für den Chat, Haiku 5.5 für Routine; die KI liest alles im
  Index; Verlauf nur in Cortex (`.cortex/chat-<vault>.db`); Inbox frei, Abhaken und neue Aufgaben nur nach Klick.
- Der Nutzer legt den Schlüssel selbst an (EINRICHTUNG-WINDOWS.md, Schritt 8) und trägt ihn als `CORTEX_CLAUDE_KEY`
  in `.env` ein. Nie selbst Schlüssel eintippen oder `ANTHROPIC_API_KEY` setzen. Der Client nutzt fest
  `https://api.anthropic.com`, weil die Claude-Code-Umgebung `ANTHROPIC_BASE_URL` setzt.
- Gate mit echter KI (nach dem Schlüssel): im Dock „Was steht diese Woche an?“ fragen. Erwartet: Chips „Kalender
  lesen“ und „Aufgaben lesen“, Antwort nach Tagen mit Links ins Brain. Dann „Hak A00xx ab“: Chip mit „Ausführen“,
  erst der Klick ändert `planung/aufgaben.md` (Commit in `.cortex-history/`).
- Die Inbox im echten Vault ist `00_inbox/` (laut Vault-README der Eingang für eigene Gedanken; `raw/inbox/` ist für
  externe Quellen und bleibt unberührt).

## Nachfragen (5.11., Idee des Nutzers)

- Branch `nachfragen` auf `phase-4`. Entscheidungen N1–N3 in IDEEN.md, Abschnitt 11: Karte im Tab, vier Fragearten,
  Ergebnisse als Tabelle `## Ergebnisse` in der Kursnotiz. Alles regelbasiert, ohne KI-Kosten.
- Im echten Vault fragt Uni zuerst nach Quiz 1 in Grundlagen Wirtschaftsinformatik (vorbei seit 25.10.).

## Phase 5 (5.11.)

- Branch `phase-5` auf `nachfragen`. Entscheidungen L1–L4 in IDEEN.md, Abschnitt 13: Pins und Watchlist in
  `outputs/cortex/dashboard.md`, sechs Startwerte, eigene Charts, Daten über yahoo-finance2.
- Echttest im Produktions-Build (5.11.): Yahoo liefert alle sechs Werte, den DAX-Verlauf und die Suche. Im echten
  Vault ist noch nichts angepinnt (die Dashboard-Notiz entsteht erst beim ersten Pin).
- Ohne Claude-Schlüssel geht die Bühne nur über den Tab Märkte (Pin dort); im Chat braucht sie die KI.
- Checks: typecheck, lint, 122 Vitest-Tests (83 Vault, 34 KI, 5 Märkte; der Yahoo-Test läuft mit
  `CORTEX_MARKET_LIVE=1`), 57 Playwright-Tests, axe auf Märkte und Bühne. Lighthouse (Handy, Demo-Vault) 88–94,
  schwankend wie in den Phasen davor (M12).
- Browser-Code darf aus den Paketen zur Laufzeit nur `@cortex/ai/visuals`, `@cortex/ai/youtube` und
  `@cortex/markets/types` importieren, sonst landen SDK, SQLite, Yahoo oder Zod im Bundle.

## Noch offen

1. Vorschläge, die auf den Nutzer warten: M8, M12, D3, D4, A7. Beschlossen, aber noch nicht gebaut: K3 (Termine
   direkt aus den Planungstabellen). Alltag: `pnpm cortex` (B1).
2. Ideen für später: M9 (Abhaken in der Notizansicht), M10 (Schnelleingabe als neue Zeile der Aufgabentabelle).
3. Vault-Regel „pro Arbeitsauftrag ein Eintrag in `wiki/log/JJJJ-MM-TT.md`“: Cortex schreibt bisher keinen Log-Eintrag
   (die Historie steht in `.cortex-history/`). Mit dem Nutzer klären, ob Cortex das übernehmen soll.
4. PRs in dieser Reihenfolge mergen: #3, #4, #5, #6, #7, #8, #9 (Phase 6), dann den Phase-7-PR. Nächste Phase: 8
   (Politur und Betrieb).
5. Phase 4, noch offen: KI7 (`append_daily` u. a.), KI8 (Tageszusammenfassung mit Haiku), KI10 (Eval mit echten
   Fragen, kostet etwas Geld).
6. Phase 6: Lagebild#1 mergen. Agenten-Berichte schreibt Cortex beim Öffnen von `/agenten` nach
   `outputs/agenten/<agent>/`.
7. **Am Ende gesammelt (Wunsch des Nutzers, 6.11.): alle Schlüssel und die echte Abnahme.** `CORTEX_CLAUDE_KEY` in
   `.env`; Secret `ANTHROPIC_API_KEY` im Lagebild-Repo (IDEEN.md LB4); Anbieter und Schlüssel für Stimme Stufe 2
   (ST8, braucht A4). Danach Gate Phase 4 mit echter KI und Gate Phase 7 (1,5 s bis zur ersten Silbe, ST9) messen.

## Hinweise für die Arbeit auf diesem PC

- Installieren: `pnpm install --ignore-scripts` und `pnpm rebuild esbuild sharp unrs-resolver` (better-sqlite3 hat
  das Windows-Paket schon, node-gyp würde sonst Python verlangen). pnpm genau 10.28.0.
- `git config core.autocrlf false` ist im Repo gesetzt. Git-Autor lokal `Claude <noreply@anthropic.com>`.
- `pnpm e2e` startet einen eigenen Dev-Server mit eigenem, jedes Mal geleertem Build-Ordner `.next-e2e`; `pnpm dev`
  darf weiterlaufen. Nach neuen oder entfernten Routen `pnpm dev` mit gelöschtem `apps/web/.next` neu starten.
  Lädt der Dev-Server Seiten in einer Schleife neu („HMR hash mismatch“): beenden, `apps/web/.next` löschen, neu
  starten. Das passierte am 5.11. dreimal, Ursache war ein zweiter Next-Prozess im selben `.next`.
- Der Dev-Server hält den Vault-Dienst in `globalThis`; ändert sich dessen Schnittstelle, `SERVICE_VERSION` in
  `apps/web/src/lib/vault.ts` erhöhen (Parser-Änderungen erkennt er über `PARSER_VERSION`).
- Das eingebaute Browserfenster der Desktop-App zeigt im versteckten Zustand keine Einblend-Animation: zum Ansehen
  Playwright-Screenshots nehmen.
