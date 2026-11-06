# Cortex

Persönliches Brain-Interface über dem Obsidian-Vault. Plan: [docs/PLAN.md](docs/PLAN.md) (gilt vor allem
anderen). Vorschläge, Korrekturen und Ideen: [docs/IDEEN.md](docs/IDEEN.md). Was dort auf ✅ steht, gilt wie
der Plan.

## Stand

- Phase 0 (Fundament): `/brain` listet den Vault live, Volltextsuche, Aufräumen-Liste, Detailansicht.
- Phase 1 (Design System und App-Shell): Tokens, Kernkomponenten, Styleguide `/design`, Sidebar, KI-Dock als
  Platzhalter, Befehlspalette, Heute-Screen mit Beispieldaten, Platzhalter für die übrigen Screens.
- Look und Bewegung nach der Design-Vorlage „Dashboard V18“: helle Oberfläche, Pill-Sidebar mit gleitendem
  Indikator, Seitenwechsel mit Blur-to-Sharp, Intro beim ersten Laden. Alles in [docs/DESIGN.md](docs/DESIGN.md).
- Phase 2 (Vault-Module, Branch `phase-2`): eigene Typwerte des Vaults (`typ:`), Aufgabentabellen, Ziele-Datei,
  Screens Projekte, Todos, Ziele, Uni, Brain-Graph, Abhaken über `writeNote()` mit Git-Historie. Gate mit dem
  echten Vault geprüft (5.11.).
- Phase 3 (Kalender und GitHub, Branch `phase-3`): Kalender aus der neuesten .ics im Vault (`outputs/kalender`)
  plus Fristen, Kalender-Screen Woche/Monat, Heute mit echten Terminen, Aufgaben und Fokusprojekt, GitHub-Status
  über `gh`-Anmeldung oder `CORTEX_GITHUB_TOKEN`. Kein Google OAuth (Nutzer nutzt nur den Gehirn-Kalender).
- Phase 4 (KI-Kern, Branch `phase-4`): Chat im KI-Dock mit Claude Sonnet 5.5 über den Tool Runner des Anthropic
  SDK (`packages/ai`), Streaming, Werkzeug-Chips, Bestätigungs-Chips für Abhaken und neue Aufgaben, Inbox-Notizen
  frei, Verlauf in SQLite. Tests mit gespielter KI (`CORTEX_AI=mock`).
- Nachfragen (Branch `nachfragen`, IDEEN.md Abschnitt 11): Karte „Das Gehirn fragt nach“ in Uni, Todos, Projekte und
  Ziele. Ergebnisse nach Prüfungen als Tabelle in der Kursnotiz, überfällige Aufgaben, fehlende Angaben, stille
  Projekte.
- Phase 5 (Live-Visualisierungen, Branch `phase-5`): Bühne neben dem Chat mit eigenen Charts (SVG, CSS-Animation),
  Kennzahlen, Tabellen, Zeitachsen, Graph und Medien; Marktdaten über `yahoo-finance2` (`packages/markets`); Tab Märkte;
  Pins und Watchlist in `outputs/cortex/dashboard.md`, Heute zeigt „Angepinnt“.
- Phase 6 (Agenten, Branch `phase-6`), zuerst Lagebild: eigener Bereich `/lagebild` mit eingebetteter Folge, Meldungskarten
  (Fakten, Quellen, Hintergrund) und „Nachfragen“ an die KI; Heute zeigt das echte Tagesbriefing. Agenten-Screen
  `/agenten` mit Lagebild und Jobfinder, Job-Board aus `jobs.db` (gemerkte Jobs als `typ: bewerbung`), Berichte je
  Lauf in `outputs/agenten/<agent>/`, KI-Werkzeuge `list_jobs`, `agent_status`, `run_agent` (Vorschlag).
- Phase 7 (Stimme, Stufe 1, Branch `phase-7`): Mikrofon im KI-Dock (halten = Push-to-talk, antippen = bis zur Pause),
  Freisprechen mit Unterbrechen, Antwort satzweise vorgelesen, Latenz-Overlay. Web Speech API, kein Schlüssel nötig.
  Stufe 2 (Streaming-Anbieter) und alle Schlüssel kommen am Ende (IDEEN.md Abschnitt 15). Arbeit läuft lokal auf dem
  Windows-PC. **Zuerst [docs/UEBERGABE.md](docs/UEBERGABE.md) lesen.**

## Befehle

```
pnpm install
pnpm cortex     # Alltag: Produktions-Build in .next-prod und Start (stabil)
pnpm dev        # Entwicklung: http://localhost:3000
pnpm typecheck | pnpm lint | pnpm test | pnpm e2e | pnpm build | pnpm format
pnpm screens                              # Abnahme-Screenshots nach docs/screens/
pnpm --filter @cortex/web lighthouse      # nach pnpm build && pnpm start
```

## Aufbau

- `packages/vault`: `calendar.ts` (ICS mit ical.js, neueste .ics im Vault, Fristen), `frontmatter.ts` (einzelne Felder setzen), `parse.ts` (Frontmatter, Titel, Tags inkl. `bereich`, Links, Aufgaben), `typemap.ts`
  (`type:`/`typ:` → Cortex-Typ, deutsche Status), `tasks.ts` (Obsidian Tasks und Dataview), `table-tasks.ts`
  (Aufgaben aus Markdown-Tabellen), `goals.ts` (Ziele-Datei), `views.ts` (Projekte, Kurse, Ziele),
  `schema.ts` (Pflichtfelder je Typ mit Zod, „Aufräumen“), `ignore.ts` (`.cortexignore`), `indexer.ts`
  (SQLite mit FTS5, Graph), `write.ts` (`writeNote()`, Abhaken), `history.ts` (Git außerhalb des Vaults),
  `vault.ts` (Scan, chokidar-Watcher, Ereignisse, Sichten), `questions.ts` (Nachfragen aus Regeln, Antworten
  prüfen), `results.ts` (Tabelle „Ergebnisse“ in Kursnotizen), `question-state.ts` („Später“ und „Nicht mehr fragen“
  in SQLite unter `.cortex/`), `dashboard.ts` (Dashboard-Notiz mit `cortex-card`- und `cortex-watchlist`-Blöcken).
- `packages/ai`: KI-Kern. `tools.ts` (Werkzeuge mit Zod über `betaZodTool`, lesen nur über den Index),
  `prompt.ts` (fester Systemtext, Kontext als Systemnachricht im Verlauf), `chat.ts` (Tool Runner mit Streaming,
  Stopp-Gründe, Client nur mit `CORTEX_CLAUDE_KEY` und fester API-Adresse), `proposals.ts` (Bestätigungen),
  `store.ts` (SQLite für Verlauf und Vorschläge), `service.ts` (eine Runde: Kontext, Werkzeuge, Speichern),
  `mock.ts` (gespielte KI für Tests), `visuals.ts` (Zod-Schemas der Bühne, auch als `@cortex/ai/visuals` für den
  Browser), `stage-tools.ts` (`market_*`, `show_*`, `add_to_watchlist`).
- `packages/lagebild`: Lagebild-Folgen laden (GitHub Pages `data/`, sonst `folgen/` im Repo, sonst Demo), Schema 2/3
  in `schema.ts` (auch `@cortex/lagebild/schema` für den Browser), Artikeltext in `article.ts`, Testfolge in `beispiel.ts`.
  KI-Werkzeuge dazu in `packages/ai/src/lagebild-tools.ts`. Der Player selbst (Globus, Stimmen, Erklär-Grafiken) ist aus dem
  Lagebild-Repo nach `apps/web/src/lagebild-app/` kopiert (Stil des Repos, in `.prettierignore`); eigene Teile nur
  `mount.ts` und das Ende von `lagebild.css`. Rahmen in `components/lagebild/lagebild-stage.tsx`, Texturen und Weltkarte in
  `public/lagebild/`. Pflege: IDEEN.md LB10.
- `packages/agents`: Agenten-Beschreibungen (`registry.ts`, wie `cortex.agent.json`), `jobfinder.ts` (jobs.db lesen),
  `board.ts` (Job-Board aus Treffern und Bewerbungsnotizen), `reports.ts` (Berichte für den Vault), `mock.ts`
  (erfundene Jobs, `CORTEX_AGENTS=mock`); Typen auch als `@cortex/agents/types` für den Browser. KI-Werkzeuge dazu
  in `packages/ai/src/agent-tools.ts`, Server-Teil `apps/web/src/lib/agents.ts`, API `/api/agents`, `/api/agents/run`,
  `/api/jobs`, Screen `agenten/`. Bewerbungen im Vault: `packages/vault/src/jobs.ts`.
- `packages/voice`: Stimme ohne Abhängigkeiten (auch Browser): Schnittstellen `SpeechToText`/`TextToSpeech`,
  `SentenceStream` (satzweise vorlesen), `speech-text.ts` (Markdown → vorlesbar), `isBargeIn` (Unterbrechen statt Echo),
  `LatencyTrace`. Im Browser: `apps/web/src/lib/voice/` (`store.ts` klein im Start-Bundle, `controller.ts` und
  `web-speech.ts` erst beim ersten Klick, `fake.ts` für Tests mit `localStorage` „cortex-voice-provider“ = „fake“),
  Knöpfe in `components/voice/`.
- `packages/markets`: Marktdaten hinter `MarketProvider` (`yahoo.ts` über yahoo-finance2, `mock.ts`), Zwischenspeicher
  in `index.ts`; Typen und Schemas auch als `@cortex/markets/types` für den Browser.
- `apps/web`: Next.js 16 (App Router, Turbopack), Tailwind 4, shadcn/ui als Basis.
  - Design System: Tokens und Choreografie-Klassen in `src/app/globals.css`, Zeitwerte in `src/design/motion.ts`,
    Komponenten in `src/components/ui/` (Card mit `index`, Stat, Bars, Donut, CountUp, PillTabs, WeekStrip, Tip,
    RevealWords), gleitende Indikatoren über `src/lib/use-indicator.ts`. Übersicht unter `/design`.
  - App-Shell: `src/components/shell/` (Pill-Sidebar, KI-Dock, Befehlspalette, Handy-Leiste, Tastenkürzel,
    Seitenwechsel in `app-shell.tsx` und `use-navigation.ts`). UI-Zustand in Zustand (`src/lib/ui-store.tsx`),
    Startwerte aus Cookies. Eine SSE-Verbindung für die ganze App (`src/lib/vault-events.tsx`).
  - Screens unter `src/app/(app)/`: Heute (`page.tsx`, Beispieldaten aus `src/mocks/heute.ts`), `brain/` (Liste
    und Graph, `graph-view.tsx` mit d3-force, erst bei Bedarf geladen), `projekte/`, `todos/`, `ziele/`, `uni/`,
    `design/`, Platzhalter für spätere Phasen über `[screen]/` mit den Angaben aus `components/shell/nav.ts`.
    Screens halten ihre Daten mit `src/lib/use-vault-data.ts` live (lädt bei jedem Vault-Ereignis nach).
  - Server: `src/lib/vault.ts` hält einen Vault-Service pro Prozess (Schlüssel mit `SERVICE_VERSION` und
    `PARSER_VERSION`). API: `/api/notes` (Liste, `?q=` Suche), `/api/notes/[...path]` (GET; PATCH setzt Frontmatter-Felder), `/api/tasks` (GET; POST
    hakt ab, nur gleiche Herkunft und JSON), `/api/views/[view]` (projects, courses, goals, graph), `/api/calendar?from&to`, `/api/github`, `/api/events` (SSE),
    `/api/lagebild` (Folge, Tage, letzter Lauf), `/api/lagebild/run` (Tages-Update im Lagebild-Repo starten), Screen
    `lagebild/`, Server-Teil `src/lib/lagebild.ts`. Fragen von außen ins Dock über `askAbout()` in `chat-client.ts`.
    `/api/markets` (Kurse), `/api/markets/history`, `/api/markets/search`, `/api/dashboard` (GET; POST pin, unpin,
    watchlist). Bühne in `components/visuals/` (`chart.tsx`, `blocks.tsx`, `visual-card.tsx`, `stage.tsx`, nachgeladen
    über `lazy-stage.tsx`), Zustand in `src/lib/stage-store.ts`, Server-Teil `src/lib/markets.ts`, Screen `maerkte/`.
    `/api/questions` (GET `?screen=`; POST beantwortet, `later`/`never` stellen zurück), Karte in
    `components/questions/nachfragen.tsx`, Server-Teil `src/lib/questions.ts`.
    `/api/chat` (GET Verlauf; POST Frage, Antwort als SSE), `/api/chat/proposals/[id]` (Vorschlag ausführen oder
    ablehnen). Chat-Dienst in `src/lib/chat.ts`, im Browser `src/lib/chat-client.ts`, Dock in
    `components/shell/ki-dock.tsx` mit `chat-text.tsx` (Wikilinks werden Links ins Brain).
    GitHub in `src/lib/github.ts` (nur Server, 10 Min. Cache, `CORTEX_GITHUB=mock` für Tests). Heute aus echten
    Daten über `src/lib/heute.ts`, der Rest bleibt Beispiel aus `src/mocks/heute.ts`.
  - Tests in `apps/web/e2e/` (Playwright, axe). Screenshots über das Projekt `screens`.
- `demo-vault/`: frei erfundene Daten. Gilt, wenn `VAULT_PATH` fehlt.
- Index liegt in `.cortex/` (gitignored, nie im Vault, jederzeit löschbar). Git-Historie der Schreibvorgänge in
  `.cortex-history/` (gitignored, nie im Vault, **nicht löschen**).

## Regeln

- Auf Deutsch antworten, Code-Kommentare auf Deutsch.
- TypeScript strict, Zod an jeder Grenze (API, Tools, Vault-Schreiben).
- Der Vault ist die Wahrheit: nie direkt in Dateien schreiben, nur über `writeNote()` (Zod, Konfliktschutz per
  Hash, atomar, Commit `cortex: …`). Der echte Vault folgt eigenen Regeln (`CLAUDE.md` im Vault): `typ:` statt
  `type:`, Aufgaben in `planung/aufgaben.md`, Ziele in `me/ziele.md`, `me/privat/` nie einlesen. Cortex
  übersetzt, statt den Vault umzuschreiben.
- Ändert sich die Parser-Logik, `PARSER_VERSION` in `parse.ts` erhöhen; ändert sich das Tabellenschema,
  `SCHEMA_VERSION` in `indexer.ts`. Der Index baut sich dann selbst neu auf.
- Keine Secrets im Client oder im Vault. Der Claude-Schlüssel heißt `CORTEX_CLAUDE_KEY` und wird explizit an
  den Client übergeben, mit fester Adresse `https://api.anthropic.com` (Claude Code setzt `ANTHROPIC_BASE_URL`).
  `ANTHROPIC_API_KEY` nie setzen, weder im Code noch in `.env` noch im Terminal.
- KI-Werkzeuge: Lesen nur über den Index (`.cortexignore` gilt). Schreiben frei nur in die Inbox; alles andere als
  Vorschlag, den erst der Klick im Chat über `/api/chat/proposals` ausführt. Kein Werkzeug zum Löschen oder Senden.
- Keine echten Vault-Inhalte ins Repo. Testdaten nur erfunden (Demo-Vault oder Testordner im Temp-Verzeichnis).
- UI nur mit Komponenten aus dem Design System, Look und Werte nach `docs/DESIGN.md`. Neue Farben nur als Token
  in `globals.css`, Text mit mindestens 4,5:1 Kontrast in hell und dunkel.
- Bewegung per CSS (Choreografie-Klassen, Übergänge), nur `transform`, `opacity`, `filter`. Karten bekommen
  `index` in Lesereihenfolge. Keine Animationsbibliothek im Start-Bundle (Lighthouse).
- Klassen über `cn()` zusammenführen. Neue eigene Tailwind-Größen in `src/lib/utils.ts` bei tailwind-merge
  eintragen, sonst verschwinden sie.
- Count-ups schreiben denselben Textknoten um (nicht ersetzen), sonst verschiebt sich die LCP-Messung.
- Selten genutzte Teile (Palette, Overlays, Bühne, angepinnte Karten) mit `next/dynamic` erst bei Bedarf laden.
- Browser-Code importiert aus den Paketen zur Laufzeit nur `@cortex/ai/youtube`, `@cortex/agents/types`,
  `@cortex/lagebild/labels` und `@cortex/voice` (alle ohne Zod), sonst nur `import type`. Die Hauptexporte ziehen SDK, SQLite und Yahoo
  mit, Module mit Zod-Schemas rund 25 KB Zod (Lighthouse).
- Eine Phase pro Branch (`phase-N`), am Ende ein Pull Request.
- Abweichungen vom Plan und neue Ideen zuerst als Vorschlag in `docs/IDEEN.md`, entscheiden tut der Nutzer.
- Next.js 16 weicht von älteren Versionen ab: vor neuem Next-Code `apps/web/AGENTS.md` beachten.
- Lädt der Dev-Server jede Seite in einer Schleife neu („HMR hash mismatch“), ist der Turbopack-Cache kaputt:
  `pnpm dev` beenden, `apps/web/.next` löschen, neu starten. Ursache war ein zweiter Next-Prozess im selben Ordner;
  `pnpm e2e` nutzt deshalb `.next-e2e` (`CORTEX_DIST_DIR`) und darf parallel zu `pnpm dev` laufen.

## Definition of Done

typecheck, lint und Tests grün. Bei UI zusätzlich Playwright-Screenshots geprüft, axe ohne Fehler,
Lighthouse ab 90.

## Versionen

Node ≥ 22.22 (chokidar 6; auf dem PC läuft 26), @anthropic-ai/sdk 1.5 (Tool Runner, nur Server), pnpm 10.28 (`packageManager`), TypeScript 6 (nicht 7: typescript-eslint unterstützt 7 noch nicht),
ESLint 9 (eslint-config-next), Next.js 16.4, Tailwind 4, Zod 4, better-sqlite3 13, Playwright 1.63,
cmdk 1, next-themes, Zustand 5, Prettier 3, d3-force 3 (nur Graph, nachgeladen), ical.js 2 (nur Server). Keine Animationsbibliothek:
Bewegung läuft über CSS.
