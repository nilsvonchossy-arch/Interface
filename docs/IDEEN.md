# Ideen, Vorschläge, Inspiration

Platz für alles, was über den Bauplan hinausgeht oder ihn korrigiert. Der Plan ([PLAN.md](PLAN.md)) bleibt
verbindlich. Was hier auf ✅ steht, gilt wie der Plan; alles andere wartet auf deine Entscheidung.

**Status:** 💡 Idee (Inspiration, nicht geplant) · 🟡 Vorschlag (wartet auf deine Entscheidung) ·
✅ übernommen · ❌ verworfen

Neue Ideen einfach unten anhängen, auch halbe. Claude ergänzt hier, statt still vom Plan abzuweichen.

---

## 1. Was in deinen Repos steht (Korrekturen zum Plan)

Geprüft am 4.11.2026, nur gelesen, nichts geändert.

| Repo | Annahme im Plan | Befund | Folge für Cortex |
|---|---|---|---|
| `Lagebild` | Tagesupdate-Agent | ✔ stimmt. Läuft täglich per GitHub Actions und schreibt schon heute strukturierte Daten: Branch `daten`, je Tag `JJJJ-MM-TT.json` mit Meldungen, geprüften Fakten (A1, A2 …), Quellen, Schlagworten und Audio | Cortex kann die Datei direkt lesen. Lagebild muss dafür nichts ändern (siehe A1) |
| `Jobfinder` | Jobfinder-Agent | ✔ stimmt. Workflow heißt `daily.yml` (nicht `run.yml`), hat Eingaben `dry_run`, `rescore`, `hours_old`. Alle bewerteten Stellen liegen als `jobs.db` (SQLite) im Branch `state`, Treffer ab Score 7 werden GitHub-Issues. Dein Status (gemerkt, beworben …) liegt nur lokal im Jobfinder-Dashboard | Cortex liest `jobs.db` bzw. die Issues. Der Bewerbungsstatus sollte als `type: job` in den Vault wandern, dann ist Cortex die Wahrheit dafür |
| `Posteingang-demo` | Mail-Agent | ✘ Kunden-Demo für eine erfundene Hausverwaltung (Python, Streamlit, erfundene Testmails), Phase 2 von 6 offen | In Cortex ein **Projekt**, kein Agent. Ein echter persönlicher Mail-Agent wäre neu und hängt an offener Frage 4 |
| `ki-agenten-portfolio` | weitere Agenten | Python-Prototypen (Lead-Qualifizierung, Telefonassistent) mit Evaluationsläufen, keine geplanten Läufe | Projekte; Trefferquote und Kosten aus den Evaluationen eignen sich als Kennzahl-Kacheln |
| `lead-agent`, `-client-onboarding-agent` | weitere Agenten | nur README | Projektideen (`status: idea`) |
| `TT-Automation` | Automatisierung | Business mit Daten: `daten/video-kpis.csv`, `daten/produkte.csv`, Wochenberichte | Bester Kandidat für `show_kpis` und Zielfortschritt. Cortex liest die CSV direkt |
| `Webapp` | eigene App | Auslandsuni-Finder, live auf Vercel | Projekt, `status: done` |
| `Web-App-auslandssemester` | eigene App | leer | vorerst ignorieren |

Übernommen aus deinen anderen Repos ✅: Der Claude-Schlüssel heißt `CORTEX_CLAUDE_KEY` und wird im Code
explizit übergeben. `ANTHROPIC_API_KEY` wird nie gesetzt, sonst rechnet auch Claude Code über die API ab
statt über dein Abo.

## 2. Architektur

**A1 🟡 Adapter statt Manifest-PRs.** Der Plan sieht `cortex.agent.json` in jedem Agenten-Repo vor (Phase 6
mit je einem Pull Request). Lagebild, Jobfinder und TT-Automation liefern ihre Ergebnisse aber schon in
lesbarer Form. Vorschlag: Die Beschreibungen liegen in Cortex (`agents/<id>.json`, gleiches Schema wie das
Manifest, plus Feld `source`: `branch-json`, `branch-sqlite`, `issues`, `csv`, `report-md`). Die Agenten-Repos
bleiben unberührt. Liegt doch ein Manifest im Repo, hat es Vorrang. Das spart die PR-Runde in Phase 6 und
passt noch besser zu „Agenten bleiben eigene Repos“.

**A2 ✅ KI-Kern mit dem Tool Runner des Anthropic-SDK statt mit dem Agent SDK.** Das Agent SDK ist Claude
Code als Bibliothek: eingebaute Datei-, Bash- und Websuch-Tools, die der Plan zum großen Teil wieder
abschaltet, dazu die volle Claude-Code-Schleife. Für einen Chat mit eigenen Tools ist der Tool Runner
(`client.beta.messages.toolRunner` mit `betaZodTool`) schlanker. Die Tools werden direkt mit Zod beschrieben
(passt zur Regel „Zod an jeder Grenze“), er streamt, und pro Runde gibt es einen Haken für
Bestätigungs-Chips. Weniger Schichten heißt auch weniger Latenz, und das zählt für die 1,5 Sekunden bei der
Stimme. Das Agent SDK bleibt als eigener Modus für lange Aufträge möglich („recherchiere und schreib mir
einen Bericht“).

**A3 ✅ (Phase 4: Sonnet für den Chat, Haiku für Routine) Modellwahl messen statt raten.** Preise laut Anthropic (Stand Oktober 2026, pro Million Tokens Ein-/Ausgabe):
Haiku 5.5 $0.10/$0.50, Sonnet 5.5 $2/$10, Opus 5.5 $4/$20. Haiku 5.5 ist so günstig, dass Routine
(Tageszusammenfassung, Aufräum-Vorschläge, Vorfilter) praktisch nichts kostet. Vorschlag: vor Phase 4 eine
kleine Evaluation mit 15–20 typischen Fragen an deinen Vault, wie im ki-agenten-portfolio, dann pro Aufgabe
das günstigste Modell, das besteht.

**A4 🟡 (vertagt auf Stufe 2 der Stimme, siehe ST8) Eigener Server-Prozess spätestens für die Stimme.** Watcher, SQLite, Agent-Runner und
Sprach-Streaming sind langlebige Prozesse. Next.js-Route-Handler können keine WebSockets. Phase 0 löst das
mit einem Singleton im Next-Server, das reicht für Text und Live-Updates (SSE). Vor Phase 4 entscheiden:
(a) Next behalten und einen kleinen Hono-Server (`apps/server`) für Stimme und Agenten daneben stellen, oder
(b) ganz auf Vite-SPA plus Hono wechseln. Empfehlung: (a).

**A5 ✅ Styleguide-Route statt Storybook (umgesetzt in Phase 1, `/design`).** Eine Seite `/design` in der App zeigt Tokens und Komponenten.
Gleiche Tokens, kein zweites Build-System, und Playwright fotografiert sie mit den anderen Screens.

**A6 ✅ Zeitpunkt Phase 8 wie im Plan · Richtung Option A: Windows-PC plus Tailscale (Stand 4.11.: Vault liegt
in Dropbox, zieht auf einen Windows-PC, der meistens läuft; Cortex soll auf iPad, Handy und Computer laufen).
Endgültig gewählt wird in Phase 8.** Mikrofon und PWA brauchen HTTPS, daher reicht
es nicht, den PC im WLAN freizugeben. Optionen:

| Option | Cortex läuft | Zugang iPad/Handy | Kosten | Haken |
|---|---|---|---|---|
| A: Windows-PC + Tailscale (Empfehlung) | auf dem PC, liest den Dropbox-Ordner direkt | Tailscale-App, `https://<pc>.<tailnet>.ts.net` per `tailscale serve`, auch unterwegs | kostenlos (Privatnutzung) | nur, solange der PC an ist |
| B: Windows-PC + Cloudflare Tunnel | auf dem PC | öffentliche Adresse mit eigener Domain | Domain | öffentlich, Login ab Tag 1 nötig |
| C: kleiner Server (VPS) | in der Cloud, immer an | Domain mit HTTPS oder Tailscale | einige € im Monat | Vault-Kopie auf dem Server, Abgleich mit Dropbox in beide Richtungen, Wartung |
| D: Vercel, Netlify | – | – | – | passt nicht: keine dauerhaften Prozesse, kein Watcher, kein SQLite |

Warum A: Vault, Schlüssel und Index bleiben auf dem PC, Live-Updates kommen über den Dropbox-Client, Tailscale
ersetzt vorerst den Login (Auth.js kann warten), Agenten laufen ohnehin auf GitHub. Folge für den Plan: Der
Zugang von iPad und Handy kommt früher als Phase 8, ohne eigenen Server. Wird „nur wenn der PC an ist“
lästig, zieht Cortex unverändert auf einen kleinen Rechner, der immer läuft, oder auf Option C.

**A7 🟡 Schutz-Hook aus dem Plan noch nicht aktiv.** Der `PreToolUse`-Hook, der Claude Code das Schreiben in
`.env` und in den echten Vault verbietet, steht noch aus. Hooks und Freigaben sind Einstellungen für Claude
selbst und wurden deshalb nicht automatisch angelegt. Wenn du willst: ausdrücklich freigeben, dann lege ich
`.claude/settings.json` mit dem Hook an (kleines Node-Skript, prüft `file_path` gegen `.env*` und `VAULT_PATH`;
der Demo-Vault bleibt beschreibbar).

## 3. Datenschicht

- **D1 ✅ (Veto möglich)** `title` gilt als vorhanden, wenn es einen Dateinamen oder eine erste Überschrift
  gibt. Sonst stünde fast jede echte Obsidian-Notiz unter „Aufräumen“.
- **D2 ✅** `repo` bei `project` optional (in M2 aufgegangen, 5.11.). Wenn vorhanden, wird das Format geprüft.
- **D3 🟡** `grade` bei `course` erst nach Semesterende verlangen. Derzeit Pflicht wie im Plan: Deine zwei Kurse
  stehen deshalb unter „Aufräumen“ („grade fehlt“).
- **D4 🟡** `projects` bei Zielen mit `horizon: life` optional machen.
- **D5 ✅** Auslegung von „note: tags, links“: mindestens ein Tag und ein Link irgendwo in der Notiz, nicht zwingend im Frontmatter.
- **D6 ✅** Agentenberichte ohne Titel heißen „Jobfinder · 2026-11-04“ statt nur nach dem Datum.
- **D7 ✅** Index merkt sich Schema- und Parser-Version und baut sich bei Änderungen selbst neu auf.
- **D8 💡** Gleiche Dateinamen in verschiedenen Ordnern: Links gehen derzeit auf den passenden Pfad, sonst
  auf den kürzesten. In Phase 2 an deine Obsidian-Einstellung für neue Links anpassen.
- **D10 ✅ Dropbox synchronisiert, Git ist nur die Historie** (Freigabe 5.11., umgesetzt besser als vorgeschlagen).
  Das Git-Verzeichnis liegt in `.cortex-history/` im Cortex-Repo (gitignored), Git läuft mit `--git-dir` und
  `--work-tree`. Im Vault entsteht **keine** Datei, auch keine `.git`-Datei. Versioniert werden nur Dateien, die
  Cortex schreibt: vorher ein Commit „Stand vor Änderung“ (fängt Änderungen vom iPad ein), danach „cortex: <Aktion>“.
  Den Vault-Ordner in Dropbox „offline verfügbar“ machen, sonst sieht Cortex Dateien nur als Platzhalter.
- **D9 💡** Ähnlichkeitssuche (sqlite-vec) braucht Embeddings. Anthropic bietet keine eigenen an, also ein
  lokales Modell oder ein Anbieter wie Voyage. Erst angehen, wenn die Volltextsuche nicht reicht.

## 4. Aus Phase 1

- **P1 ✅ Akzentfarbe: Lavendel** aus der Design-Vorlage (4.11.). Die Auswahl Indigo/Koralle/Mint ist entfernt.
- **P2 ✅** Zeitzone für Begrüßung und Termine: `CORTEX_TIMEZONE`, Standard `Europe/Vienna`.
- **P3 ✅** Der Heute-Screen ist mit „Beispieldaten“ markiert. Die Typen in `src/mocks/heute.ts` bleiben,
  wenn ab Phase 2/3/6 echte Daten kommen.
- **P4 💡 Persönliche Anrede** wie im Lagebild („Guten Morgen, …“), einstellbar statt im Code.
- **P5 💡 Kurzbefehle zum Lernen:** `?` zeigt alle Tastenkürzel als Übersicht.

### Design-Vorlage „Dashboard V18“ (4.11.), übertragen am 4./5.11.

Details in [DESIGN.md](DESIGN.md). Was sinngemäß übertragen wurde, weil die App Vorrang hat:

- **V1 ✅** Hell ist jetzt Standard (Plan sagte dark-first). Dunkel bleibt wählbar und ist sinngemäß übertragen.
- **V2 ✅** Sidebar ist immer die schmale Pill. Das Einklappen (`[`) entfällt. Unten statt Einstellungen/Logout:
  Suche, KI, Hell/Dunkel, Styleguide (Cortex hat keine Anmeldung). Live-Status als Punkt am Logo.
- **V3 ✅** Meta-Text dunkler als in der Vorlage (Kontrast 4,5:1), ebenso Akzent-Text und Text auf dem Lavendel-Knopf.
- **V4 ✅** KI-Dock bleibt rechts als schwebende weiße Karte (in der Vorlage sitzen dort Kalender und Updates).
  Kalender-Wochenleiste und dunkle Akzentkarte stehen deshalb im Heute-Screen.
- **V5 ✅** Indikatoren gleiten per CSS (`translate`, 420 ms Expo-Kurve), nicht per Feder in einer
  Animationsbibliothek. Die Vorlage nennt das als gleichwertigen Ersatz, Lighthouse bleibt so über 90.
- **V6 ✅** Befehlspalette öffnet ohne Animation (Emil Kowalski: Tastatur-Aktionen nie animieren). Keine Glas-Flächen mehr.
- **V7 ✅** Seiten werden über die Sidebar vorab geladen (`prefetch`, höchstens 60 s alt), damit der Seitenwechsel
  sofort beginnt. Das Brain lädt nach einem Wechsel zusätzlich frisch.
- **V8 💡** Echtes 3D-Objekt oder Illustration statt der Verlaufs-Blüte im Banner.
- **V9 💡** Donut für den Vault im Brain (Notizen nach Typ) und Balken für „erledigt pro Wochentag“, sobald echte Daten da sind.

## 5. Ideen (Inspiration, nichts davon ist geplant)

- **I1 💡 Zeitmaschine.** Der Vault ist ein Git-Repo, also kennt Cortex jeden früheren Stand: Schieberegler
  „Wie sah mein Zielbaum vor drei Monaten aus?“, Fortschrittskurven aus der Historie, ohne zusätzlichen Speicher.
- **I2 💡 Abendrunde.** Zwei Minuten per Stimme: Was lief? Was bleibt offen? Top 3 für morgen. Schreibt
  die Daily von heute und legt die von morgen an. Schließt den Kreis zum Heute-Screen.
- **I3 💡 Faktenregel wie im Lagebild.** Jede Aussage der KI über deinen Vault trägt einen Verweis (Notiz
  und Zeile), die Bühne zeigt ihn als Quellen-Chip. Ohne Beleg sagt die KI, dass sie es nicht weiß.
- **I4 💡 Wochenrückblick als Story.** Sonntags: Commits, erledigte Aufgaben, Zielfortschritt,
  TikTok-Zahlen, Bewerbungen, als Karte im Stil des „Wrapped“ aus dem Auslandsuni-Finder.
- **I5 💡 Aufräumen als Kartenstapel.** Die KI schlägt fehlendes Frontmatter vor, du bestätigst mit Ja
  oder Nein, jede Bestätigung ist ein Commit.
- **I6 💡 Dashboards sind Notizen.** „Pin“ speichert nicht nur eine Karte, sondern ganze Arbeitsflächen
  (`type: board`). Dann geht auch: „Bau mir ein Board für die Prüfungswoche.“
- **I7 💡 Ruhemodus fürs iPad quer.** Uhr, nächster Termin, Top 3, im Hintergrund der Globus aus dem
  Lagebild, wie ein Smart Display auf dem Schreibtisch.
- **I8 💡 Erfassen von überall.** iOS-Kurzbefehl oder Teilen-Menü schickt Text, Link oder Sprachnotiz an
  `/api/inbox` (braucht Online-Betrieb).
- **I9 💡 Kosten-Kachel.** API-Kosten pro Tag wie im Lagebild-Log, mit Warnung vor dem Limit.
- **I10 💡 Lernkarten aus Notizen.** Spaced Repetition für die Uni-Kurse, Abfrage per Stimme im Freisprech-Modus.
- **I11 💡 „Was habe ich vergessen?“** Überfällige Aufgaben, Projekte ohne `next_action`, Ziele ohne
  Fortschritt seit 30 Tagen. Der Index findet das ohne KI-Kosten, die KI formuliert nur.

## 6. Offene Fragen aus dem Plan – meine Empfehlung

1. **Wo läuft Cortex?** Antwort (4.11.): Vault liegt in Dropbox und wird in Obsidian auf dem iPad genutzt,
   zieht auf einen Windows-PC. Cortex soll auf iPad, Handy und Computer laufen. Der PC läuft meistens.
   Aufs iPad kommt der Vault über Dropbox; Claude (claude.ai) ist ebenfalls mit Dropbox verbunden.
   Zugang von iPad und Handy erst in Phase 8. Richtung: A6, Option A. Cortex braucht auf dem PC die
   Dropbox-Desktop-App mit dem Vault-Ordner „offline verfügbar“.
2. **Welches Repo ist welcher Agent?** Lagebild ist das Tagesupdate. Posteingang-demo ist kein
   Mail-Agent (siehe Abschnitt 1).
3. **Kalender:** Google Calendar plus Uni-Stundenplan als ICS. Falls die Uni keinen ICS-Export bietet,
   Termine als Notizen (`type: event`) erfassen.
4. **Mails und Noten:** Annahme passt (opt-in). Noten liegen ohnehin im Vault, also reicht die
   Ordner-Allowlist plus `.cortexignore`.
5. **Sprache:** Deutsch zuerst. Die Modelle können beides, die Grenze setzt der STT-Anbieter.
6. **Vault-Struktur:** Brauche ich vor Phase 2: deine Ordner und Frontmatter-Gewohnheiten, oder Lesezugriff
   auf eine Kopie.
7. **Umsetzung:** Ja, Phase für Phase. Für den KI-Kern siehe A2.

## 7. Was Phase 0 und 1 anders machen als der Plan

- Ein **erfundener Demo-Vault** (`demo-vault/`) liegt im Repo. Ohne `VAULT_PATH` zeigt Cortex ihn. So lässt
  sich alles testen, ohne dass echte Inhalte ins Repo kommen.
- Next.js 16 legt `apps/web/AGENTS.md` an: Hinweise für KI-Agenten zu geänderten Next-APIs. Bleibt im Repo.
- TypeScript 6 statt 7, weil typescript-eslint TypeScript 7 noch nicht unterstützt. ESLint 9 wegen eslint-config-next.
- `/api/tasks` gibt es schon jetzt (alle Aufgaben, nach Fälligkeit). Das ist billig und bereitet Todos und KI-Tools vor.
- Phase 1: Styleguide `/design` statt Storybook (A5). Bewegung per CSS statt Framer Motion (V5). Die
  Befehlspalette sucht schon live im Vault. Platzhalter-Seiten zeigen für jeden Screen, was in welcher Phase kommt.
- Nebenbei behoben: Bei zwei Notizen gleichen Namens hing das Linkziel von der Einlese-Reihenfolge ab.

## 8. Phase 2: Der echte Vault (Scan vom 5.11.2026, nur gelesen)

Vault: `Dropbox/Apps/remotely-save/Mein Gehirn 4` (laut Vault-Regeln die verbindliche Fassung; das iPad gleicht
per Remotely Save ab, beim Start und alle 5 Minuten, versteckte Ordner werden nicht synchronisiert).
Gate Phase 0 damit: 497 Notizen, 489 ohne Typ, 0 Aufräumen; eine neue Notiz vom iPad kam live per SSE an.

Befund: Der Vault hat ein eigenes Typ-System im Feld `typ:` (326 Notizen), dazu `status`, `bereich` (Liste),
`erstellt`, `aktualisiert`, `id` (P…, A…, I…). Aufgaben stehen nicht als Checkboxen, sondern als Tabelle in
`planung/aufgaben.md` (Spalten ID, Handlung, Bereich mit Projekt-ID, Status offen/in_arbeit/erledigt, Frist als
Freitext). Ziele gehören laut Vault-Regeln nach `me/ziele.md` (derzeit leere Vorlage).

- **M1 ✅ Cortex liest `typ:`** (Entscheidung 5.11.) und übersetzt die Werte, im Vault ändert sich nichts.
  `type:` hat Vorrang, falls beides da ist.

  | `typ` im Vault | Cortex-Typ |
  |---|---|
  | projekt | project |
  | tag | daily |
  | kurs, kursuebersicht | course |
  | bewerbung | job |
  | alle übrigen (quelle, thema, idee, video, konzept, vergleich, entscheidung, …) | note |

  Der ursprüngliche Wert bleibt sichtbar (in der Notizansicht „Notiz · Quelle“), damit nichts verloren geht.
  Bei der Umsetzung angepasst (vom Nutzer bestätigt am 5.11.):
  - Notizen **ganz ohne** `typ` bleiben „Ohne Typ“ (147 Stück), statt zu `note` zu werden. Das ist ehrlicher, und
    „Ohne Typ“ zeigt, wo noch eingeordnet werden kann.
  - Notizen mit eigenem Typ (`quelle`, `thema`, …) werden nicht auf Tags und Links geprüft. Sonst stünden rund
    300 Notizen unter „Aufräumen“; die Vault-Regeln verlangen ausdrücklich keine Mindestzahl an Links. D5 gilt
    weiter für Notizen mit ausdrücklich `type: note`.
  - `bereich: [...]` zählt wie Tags (Leerzeichen werden zu `_`).
  - Deutsche Feldnamen gelten wie die englischen: `titel` → `title`, `datum` → `date`. Das Datum darf wie der
    Titel (D1) aus dem Dateinamen kommen (`planung/tage/2026-10-24.md`).
  - Kurse: Datumsfelder wie `klausurdatum`, `quiz_1_ende`, `assignment_abgabe` erscheinen als Termine und erfüllen
    das Pflichtfeld `deadlines`.
- **M2 ✅ Projekte: Pflicht sind nur Titel und Status** (ersetzt D2). Nächster Schritt und Frist kommen aus
  `planung/aufgaben.md` über die Projekt-ID in der Spalte Bereich. `repo` optional. Status-Übersetzung:
  aktiv → active, geplant/vorgeschlagen/konzept/entwurf → idea, pausiert → paused, abgeschlossen/erledigt → done.
- **M3 ✅ Ziele-Screen liest `me/ziele.md`** (Abschnitte Vision, 3 Jahre, Jahr, Semester, Quartal-Tabelle) statt
  eigener Ziel-Notizen. Bis die Datei ausgefüllt ist, zeigt der Screen einen Hinweis.
- **M4 ✅ `.cortexignore`** im Vault mit `templates/`, `system/befehle/`, `me/privat/` (Freigabe 5.11., angelegt).
  `raw/` und `derived/` bleiben sichtbar. Remotely Save synchronisiert die versteckte Datei nicht zum iPad.
- **M5 ✅ Todos aus der Aufgabentabelle** (Freigabe 5.11.). Jede Tabelle mit Spalten für Text und Status zählt
  (ID, Bereich, Frist, „Wartet auf“ werden erkannt). „Abhaken“ setzt die Status-Zelle auf `erledigt`,
  „Rückgängig“ stellt den vorherigen Text wieder her (z. B. `in_arbeit (KI-Entwurf)`). Checkbox-Aufgaben in anderen
  Notizen bleiben sichtbar (Filter „In Notizen“). Frist: erstes Datum der Zelle, außer der erste Teil sagt „Keine
  feste Frist“ oder das Datum steht hinter „vom“/„seit“ (Herkunft, keine Frist). Projekt-ID notfalls vom Titelanfang.
- **M6 ✅ Schreiben verträgt sich mit Remotely Save.** `writeNote()` vergleicht den Hash der Datei mit dem Stand,
  auf dem die Änderung beruht, und die Zeile mit der, die der Browser kennt. Weicht etwas ab (z. B. vom iPad
  geändert), bricht es mit „Bitte neu laden“ ab. Geschrieben wird atomar über eine versteckte Temp-Datei, die
  Obsidian und Remotely Save nicht sehen. Restrisiko: Ändert das iPad dieselbe Datei, bevor Remotely Save Cortex'
  Änderung abgeholt hat, entscheidet die Konfliktregel von Remotely Save.
- **M7 ✅ Global Business 1516 als Kurs** (Freigabe 5.11., umgesetzt). Cortex hat in der Kursnotiz `typ: kurs`,
  `semester` und `lv_nummer` (beide aus dem Dateinamen) und `aktualisiert` gesetzt, über `writeNote()` mit Commit.
  Neu dafür: `PATCH /api/notes/<pfad>` setzt einzelne Frontmatter-Felder, ohne den Rest umzuformatieren
  (`frontmatter.ts`). Ein Typwechsel darf neue Pflichtfelder offen lassen; sie stehen dann unter „Aufräumen“.
  Offen bei dem Kurs: `ects`, `grade` und Termine im Frontmatter.
- **M8 🟡 Bewerbung als Job.** Die Bewerbungsnotiz unter `projekte/karriere/` (`typ: bewerbung`) steht unter
  „Aufräumen“, weil `company`, `role`, `status`, `url` fehlen. Entweder die Felder ergänzen oder
  `bewerbung` nicht als `job` übersetzen. Ebenso fehlt bei den Tagesnotizen `top3`.
- **M9 💡 Aufgaben in Notizen abhaken.** Die Notizansicht im Brain zeigt Aufgaben, hakt aber noch nicht ab. Das
  ginge mit demselben `writeNote()`.
- **M10 💡 Schnelleingabe** (Plan: „Schnelleingabe in die Inbox“) ist noch nicht gebaut. Für deinen Vault
  passender: neue Zeile in `planung/aufgaben.md` mit der nächsten freien ID, statt einer Inbox-Notiz.
- Der GWI-Projektentwurf aus `Gehirn-Sicherungen` liegt schon vollständig im Vault (`outputs/studium/GWI-1530/`,
  53 von 53 Dateien). Nichts zu kopieren.
- Behoben: `next.config.ts` hat die `.env` im Repo-Wurzelordner nie geladen (Zwischenspeicher von
  `loadEnvConfig`), Cortex zeigte deshalb immer den Demo-Vault.
- Windows: `better-sqlite3` 13 bringt das Windows-Paket mit, node-gyp verlangt trotzdem Python. Umgehung:
  `pnpm install --ignore-scripts` und `pnpm rebuild esbuild sharp unrs-resolver`.
- Behoben: Das eigene SSE-Ereignis `error` heißt wie das eingebaute Fehler-Ereignis von `EventSource`. Bei
  Verbindungsabbruch warf die App „"undefined" is not valid JSON“.
- Behoben: Teilten sich Dev-Server und Playwright-Testserver (oder `next build`) den Ordner `apps/web/.next`, geriet
  der Turbopack-Cache durcheinander („HMR hash mismatch“): Jede Seite lud im Sekundentakt neu. Der Testserver
  nutzt jetzt `.next-e2e`. Tritt es doch auf: `apps/web/.next` löschen und `pnpm dev` neu starten.
- **M11 ✅ (teilweise) Lighthouse mit dem echten Vault.** Produktions-Build, Handy-Simulation, 5.11.: mit dem Demo-Vault alle
  sieben Seiten 90–94 (wie Phase 1). Mit dem echten Vault (465 Notizen, 81 Aufgaben) Heute 92, Brain 89, Design 90,
  Todos 88, Projekte 91, Ziele 92, Uni 94; Bedienbarkeit, Best Practices und SEO überall 100. Brain zeigt deshalb
  erst 60 Notizen (mehr beim Scrollen) und Todos lange Gruppen gekürzt. Was bleibt, ist der LCP von etwa 3,5 s: Das
  größte Element ist Karteninhalt, der mit der Intro-Choreografie der Vorlage erst spät erscheint. Vorschlag: Beim
  ersten Laden den Karteninhalt nicht zusätzlich verzögern (nur die Flächen), oder das Intro nur auf Heute zeigen.
  Ändert den Look, deshalb deine Entscheidung.
  Umgesetzt (Freigabe 5.11.): Beim ersten Laden kommt der Karteninhalt mit seiner Fläche (`--card-content-delay: 0`
  unter `[data-intro]`), bei Seitenwechseln bleibt die Vorlage. Wirkung gemessen: etwa 0,1 s weniger
  Render-Verzögerung, Punkte praktisch gleich (zweite Messung: Heute 91, Brain 87, Design 89, Todos 89, Projekte 93,
  Ziele 94, Uni 94). Messwerte schwanken auf dem PC um ±3, und ein laufender `pnpm dev` drückt sie stark.
- **M12 🟡 Gemeinsames JavaScript verkleinern.** Der eigentliche Bremser ist ein gemeinsames Paket mit rund 0,6 s
  Skriptzeit in der Handy-Simulation, auch auf Seiten ohne Vault-Daten (Design 89). Vorschlag für später: Bundle
  analysieren (`next build` mit Analyse), schwere Teile der App-Shell (KI-Dock-Vorschau, Befehlspalette-Index)
  später laden. Eigene Aufgabe, nicht Teil von Phase 2.
- Windows-Hinweis Lighthouse: Das Chromium von Playwright lässt sich auf diesem PC nicht als volles Chrome starten
  (`spawn UNKNOWN`), Lighthouse läuft deshalb mit Microsoft Edge.

## 9. Phase 3: Kalender und GitHub (5.11.2026)

- **K1 ✅ Kalender aus dem Vault statt Google OAuth** (Entscheidung 5.11.: „Nur Gehirn-Kalender“). Abweichung vom
  Plan: kein Google Calendar, kein iCloud, keine Google Cloud Console. Der Vault erzeugt seinen Kalender selbst
  (`outputs/kalender/<lauf>/Mein-Gehirn-Kalender-WS2026.ics`, Uni, Sport, Cyber, Wege, Fristen); Cortex liest die
  neueste Fassung (Ordnername absteigend) mit `ical.js` (Zeitzonen, Wiederholungen). Dazu Fristen aus offenen
  Aufgaben und Kursterminen. Nichts verlässt den PC. Ordner einstellbar über `CORTEX_CALENDAR_DIR`.
- **K2 💡 Weitere Kalender** (Canvas-Feed der WU, Google, iCloud) gingen über ICS-Links mit demselben Parser.
  Termine *anlegen* (Phase 4, `create_event`) bräuchte dann doch OAuth oder einen Eintrag in der Vault-Planung.
- **K3 ✅ (für später) Kalender veraltet?** Die neueste .ics ist vom 19./20.10. Die verbindlichen Termine stehen laut Vault-Regeln
  in `planung/alltag.md` und `planung/semester.md` (Tabellen). Vorschlag: Cortex zeigt den Stand der .ics
  deutlich an (umgesetzt: Fußzeile im Kalender) und liest später die Tabellen direkt, statt auf eine neue .ics zu
  warten.
- **G1 ✅ GitHub über die vorhandene `gh`-Anmeldung** (Entscheidung 5.11.). `CORTEX_GITHUB_TOKEN` hat Vorrang,
  wenn gesetzt. Nur lesende Aufrufe, Antworten 10 Minuten zwischengespeichert, das Token verlässt nie den Server.
- **G2 ✅ P0005 ↔ `nilsvonchossy-arch/Interface`** per `repo:` im Frontmatter (mit Commit). Die übrigen Repos
  zeigt der Projekte-Screen im Bereich „GitHub“, ohne neue Notizen.
- **G3 ✅ P0005 auf `aktiv`** (Freigabe 5.11., mit Commit). Damit ist es das Fokusprojekt auf Heute.
- **H1 ✅ Heute mit echten Daten:** Termine heute, nächster Termin, Wochenleiste, fällige Aufgaben, offene Aufgaben
  (Kennzahl), Fokusprojekt mit Commits. Weiter Beispieldaten (einzeln markiert): Top 3, Quartalsziele,
  Bewerbungen, Tagesbriefing und Agenten (Phase 6).
- **B1 ✅ Für den Alltag den Produktionsmodus nutzen** (umgesetzt: `pnpm cortex`). Im Dev-Modus bringen neue oder entfernte Routen den
  Turbopack-Cache durcheinander (Neuladeschleife, heute dreimal). `pnpm build` und dann `pnpm start` ist
  stabil und schneller; nach jedem Update neu bauen. `pnpm cortex` baut in `.next-prod` und startet auf Port 3000;
  `pnpm cortex --start` startet ohne neu zu bauen. Nicht gleichzeitig mit `pnpm dev` (beide wollen Port 3000).

## 10. Phase 4: KI-Kern mit Text (5.11.2026)

Entscheidungen des Nutzers (5.11.):

- **KI1 ✅ Modelle:** Chat mit Claude Sonnet 5.5 (`claude-sonnet-5-5`, Aufwand `medium`), Routine mit Claude
  Haiku 5.5 (`claude-haiku-5-5`, vorerst nur Gesprächstitel). Server-seitiges Ersatzmodell bei Ablehnungen
  (`fallbacks: "default"`).
- **KI2 ✅ Die KI darf alles lesen**, was im Index ist. Ausgenommen bleibt, was in `.cortexignore` steht
  (`me/privat/`, `templates/`, `system/befehle/`). Die Werkzeuge lesen nur über den Index, nie direkt von der
  Platte.
- **KI3 ✅ Chatverlauf nur in Cortex** (SQLite `.cortex/chat-<vault>.db`), nicht im Vault-Ordner `chat/`.
- **KI4 ✅ Bestätigung wie im Plan:** Inbox-Notizen (`00_inbox/`) schreibt die KI ohne Rückfrage. Abhaken und neue
  Aufgaben sind nur ein Vorschlag mit Knopf „Ausführen“ im Chat. Vorschläge gelten eine Stunde, laufen genau
  einmal und prüfen vor dem Schreiben, ob die Zeile noch so aussieht (sonst Konflikt, nichts geschrieben).
- **KI5 ✅ Tool Runner statt Agent SDK** (A2). Werkzeuge mit Zod (`packages/ai/src/tools.ts`): `search_notes`,
  `read_note`, `list_tasks`, `list_events`, `list_projects`, `get_goals`, `list_courses`, `repo_status`,
  `navigate`, `open_note`, `complete_task`, `create_task`, `add_inbox_note`. Kein Werkzeug zum Löschen, Ändern
  beliebiger Notizen oder Senden.

Abweichungen und Befunde:

- **KI6 🟡 Aufgaben aus dem Chat als Tabellenzeile.** Wie M10: `create_task` hängt eine Zeile an
  `planung/aufgaben.md` an (nächste freie ID, Status offen), statt eine Checkbox-Aufgabe in einer Notiz.
- **KI7 💡 Noch nicht gebaut aus der Tool-Tabelle des Plans:** `write_note` (beliebige Notizen ändern),
  `append_daily` (in die Tagesnotiz schreiben, `typ: tag`), `create_event` (bräuchte K2),
  Agenten-Tools (Phase 6), Markt-Tools und `show_*` (Phase 5). Vorschlag: `append_daily` als nächstes, frei wie
  die Inbox.
- **KI8 💡 Tageszusammenfassung des Chats mit Haiku** (Plan: „fasst ihn am Tagesende in die Daily-Note
  zusammen“) ist noch offen. Braucht `append_daily` und einen Zeitplan.
- **KI9 ✅ Sicherheit:** Der Schlüssel heißt `CORTEX_CLAUDE_KEY`, liegt nur in `.env` und nur auf dem Server. Der
  Client geht fest an `https://api.anthropic.com`: In Claude Code ist `ANTHROPIC_BASE_URL` gesetzt, ein von dort
  gestarteter Dev-Server hätte den Schlüssel sonst an diese Adresse geschickt. Vault-Inhalte gelten im
  Systemtext als Daten, nicht als Anweisungen (Schutz gegen Prompt-Injection über Notizen).
- **KI10 💡 Eval mit 15–20 Fragen** (A3) steht noch aus. Sie kostet echtes Geld (grob unter 1 $ pro Lauf mit
  Sonnet) und braucht deinen Schlüssel.
- Tests laufen mit einer gespielten KI (`CORTEX_AI=mock`), die dieselben Werkzeuge aufruft. Die echte
  Chat-Schleife ist zusätzlich gegen einen gespielten API-Server getestet (`packages/ai/test/chat.test.ts`).
- Behoben: ESLint prüfte die Build-Ordner `.next-prod` und `.next-e2e` mit (jetzt `.next-*/**` ignoriert).

## 11. Nachfragen: Das Gehirn füllt Lücken (Idee des Nutzers, 5.11.2026)

Idee: „Das Gehirn soll automatisch, z. B. mit Pop-ups in den jeweiligen Tabs, seine Infos füllen, wo es passt. Nach
einer Prüfung fragt es im Reiter Uni nach der Note.“

Entscheidungen (5.11.):

- **N1 ✅ Karte im Tab** „Das Gehirn fragt nach“, kein Pop-up. Höchstens drei Fragen sichtbar, der Rest aufklappbar.
  Jede Frage hat „Später“ (morgen wieder) und „Nicht mehr fragen“. Beides speichert Cortex in
  `.cortex/state-<vault>.db`, nicht im Vault.
- **N2 ✅ Vier Fragearten zum Start**, alle aus Regeln, ohne KI (kostet nichts, geht ohne Schlüssel):
  - *Ergebnis nach Prüfung* (Uni): Termin wie Quiz, Klausur, Test, Abgabe oder Präsentation ist vorbei (höchstens
    120 Tage), in der Kursnotiz steht kein Ergebnis. „Quiz 1 start“ zählt nicht. Sind alle Prüfungstermine vorbei
    und fehlt eine Note, kommt die Frage nach der Endnote.
  - *Überfällige Aufgaben* (Todos): „Erledigt?“ mit Erledigt, Neue Frist oder Später. Die neue Frist ersetzt in der
    Tabelle nur das Datum („14.11.2026; Plan vom 02.11.2026“ → „20.11.2026; Plan vom 02.11.2026“), bei Checkboxen
    das 📅-Datum.
  - *Fehlende Angaben* (Uni, Projekte, Ziele): ECTS und Semester bei Kursen, Status bei Projekten, Horizont und
    Fortschritt bei Zielen. Die Note fragt Cortex nicht als Lücke ab, sondern erst nach den Prüfungen.
  - *Projekte ohne Bewegung* (Projekte): aktiv, aber seit 14 Tagen weder `aktualisiert` noch die Datei geändert.
    „Läuft weiter“ setzt `aktualisiert` auf heute, „Pausieren“ oder „Abschließen“ zusätzlich den Status (in der
    Sprache der Notiz).
- **N3 ✅ Ergebnisse als Tabelle in der Kursnotiz**: Abschnitt `## Ergebnisse` mit `| Prüfung | Datum | Ergebnis |`.
  Fehlt er, legt Cortex ihn am Ende der Notiz an. Eine Zeile „Gesamtnote“ (oder „Endnote“) gilt als Note des Kurses
  und füllt damit das Pflichtfeld. Die Uni-Karten zeigen die Ergebnisse, die KI liest sie über `list_courses`.

Ideen für später:

- **N4 💡 Zähler in der Sidebar** (kleiner Punkt an Uni, Todos …, wenn dort Fragen warten) und eine Zeile auf Heute.
- **N5 💡 Die KI fragt mit**: offene Nachfragen im Chat beantworten („Quiz 1 war 8 von 10“).
- **N6 💡 Weitere Fragen**: Bewerbungsstatus nach zwei Wochen ohne Antwort (braucht M8), Tagesrückblick am Abend,
  Ziele am Quartalsende.

## 12. Ideen des Nutzers zu Visualisierungen (5.11.2026)

Frage: „Live-Animationen auch in anderen Themen, wenn die KI mir etwas zeigt, oder ein Menüpunkt mit einer Art
Blender-Integration, wo ich Sachen mit Worten baue. Gern auch später.“

- **W1 ✅ (gehört zu Phase 5) Die Bühne gilt für alle Themen**, nicht nur Märkte: `show_kpis`, `show_table`,
  `show_timeline`, `show_graph`, `show_media` und `show_chart` mit eigenen Daten (z. B. Noten, Aufgaben pro Woche).
- **W2 💡 `show_steps`**: Erklärbild, das sich Schritt für Schritt aufbaut (Ablauf, Kreislauf, Vergleich). Kleiner
  Zusatz nach Phase 5.
- **W3 💡 Werkstatt: 3D mit Worten im Browser.** Neuer Menüpunkt. Die KI beschreibt eine Szene als JSON (Grundformen,
  Farben, Lage, Gruppen), Zod prüft sie, three.js zeigt sie drehbar und animiert (nur bei Bedarf geladen). Passt zur
  Regel „Die KI schreibt keinen UI-Code“. Aufwand etwa eine Phase. Grenzen: einfache Modelle, keine Feinarbeit.
- **W4 💡 Echtes Blender fernsteuern.** Blender auf dem PC plus eine Erweiterung (z. B. ein MCP-Server für Blender),
  über die die KI Objekte anlegt, Materialien setzt und Bilder rendert; Cortex zeigt das Ergebnis. Aufwand etwa zwei
  Phasen, braucht Blender, den Claude-Schlüssel und einen eigenen Prozess (A4). Sinnvoll nach Phase 7.

## 13. Phase 5: Live-Visualisierungen (5.11.2026)

Entscheidungen des Nutzers (5.11.):

- **L1 ✅ Pins im Vault unter `outputs/cortex/dashboard.md`** (wie im Plan als JSON-Block). Ein Block `cortex-card` pro
  Karte, dazu ein Block `cortex-watchlist`. Die Notiz entsteht beim ersten Pin, jede Änderung mit Commit. Kurs-Charts
  werden ohne Kursdaten gespeichert und beim Anzeigen frisch geladen. Ändern über `CORTEX_DASHBOARD_PATH`.
- **L2 ✅ Watchlist zum Start**: DAX (`^GDAXI`), S&P 500 (`^GSPC`), MSCI World (`EUNL.DE`), Bitcoin (`BTC-EUR`),
  Euro/Dollar (`EURUSD=X`), Gold (`GC=F`). Im Tab Märkte suchen, hinzufügen, entfernen; die KI schlägt neue Werte
  mit `add_to_watchlist` vor (Bestätigung per Klick).
- **L3 ✅ Eigene Charts statt Lightweight Charts** (Abweichung vom Plan): Linie, Fläche, Balken und Kerzen als
  SVG-Komponenten im Look von Cortex. Die Linie zeichnet sich per CSS ein (Clip-Rechteck mit `scaleX`), Balken
  wachsen, Kennzahlen zählen hoch. Kein Zusatz-Download, kein fremdes Logo. Charts und Bühne laden erst bei Bedarf.
- **L4 ✅ Marktdaten über `yahoo-finance2`** (wie im Plan) hinter einer Schnittstelle (`packages/markets`), mit
  Zwischenspeicher (Kurse 60 s, Verläufe 5 min). An Yahoo gehen nur Kürzel. `CORTEX_MARKET=mock` für Tests.

Umgesetzt:

- **Bühne** neben dem Chat: über dem Inhalt (Desktop), im KI-Blatt (Handy, damit sie im Dialog bedienbar bleibt).
  Escape schließt. Jede Karte mit Pin und Schließen; im Chat bleibt ein Knopf, der sie wieder zeigt.
- **Werkzeuge** `market_quote`, `market_history`, `show_chart` (Kurse nur mit Kürzel und Zeitraum, der Server holt
  die Daten; eigene Zahlen als `series`), `show_kpis`, `show_table`, `show_timeline`, `show_graph` (Nachbarschaft
  einer Notiz), `show_media` (Bild oder YouTube über youtube-nocookie, lädt erst nach Klick), `add_to_watchlist`.
  Alles mit Zod geprüft (`packages/ai/src/visuals.ts`), dieselben Schemas prüfen Pins beim Lesen.
- **Märkte**: großer Chart (Heute, 1 M, 6 M, 1 J, 5 J; Fläche oder Kerzen), Kennzahlen, Watchlist mit Verlauf.
- **Heute**: Abschnitt „Angepinnt“, sobald es Pins gibt.
- Gate mit gespielter KI: Der Chart steht in unter 3 s auf der Bühne (gemessen im Test). Mit Claude hängt die Zeit
  vom Modell ab (ein Werkzeugaufruf, Aufwand `medium`).

Ideen für später:

- **L5 💡 Vergleich im Chart** („DAX gegen MSCI World, 1 Jahr“): mehrere Kursreihen, auf 100 normiert.
- **L6 💡 Kurs-Alarm** („Sag Bescheid, wenn Bitcoin unter 60.000 fällt“), braucht einen Zeitplan (Phase 6).
- **L7 💡 Bilder aus dem Vault** auf der Bühne zeigen (Anhänge), statt nur Adressen aus dem Netz.

## 14. Phase 6: Agenten, zuerst Lagebild (6.11.2026)

Befund (6.11., nur gelesen): Lagebild startet jeden Morgen, überspringt das Update aber, weil im Repo kein Secret
`ANTHROPIC_API_KEY` liegt („Kein ANTHROPIC_API_KEY gesetzt – Tages-Update übersprungen“). Den Branch `daten` gibt es
deshalb nicht; vorhanden sind die Demo-Folge (27.10.) und `folgen/2026-10-29.json` (von Hand erstellt). Jobfinder
läuft täglich (`jobs.db` im Branch `state`, ein Issue pro Tag). TT-Automation und ki-agenten-portfolio haben keine
Workflows.

Entscheidungen des Nutzers (6.11.):

- **LB1 ✅ Eigener Bereich „Lagebild“** in Cortex (neuer Punkt in der Sidebar, Taste G dann L). Oben die Folge im
  Original-Player (Lagebild-App von GitHub Pages, lädt erst nach Klick), darunter jede Meldung als Karte: Format
  (Im Fokus, Aufmacher, Meldung, Kurz notiert), Relevanz, Zahl, Vergleich, Termin, Hintergrund, Zeitleiste,
  Akteure, Ursache-Wirkung, alle geprüften Fakten, Quellen. Heute zeigt die ersten drei Meldungen als Tagesbriefing.
- **LB2 ✅ Nachfragen**: Knopf an jeder Meldung legt die Frage ins KI-Dock und schickt die Meldung als Kontext mit.
  Die KI antwortet aus den geprüften Fakten und dem Volltext der Quellen (Werkzeuge `lagebild_briefing`,
  `lagebild_story`, `lagebild_source`). Artikel nur von Adressen, die Lagebild selbst als Quelle nennt.
- **LB3 ✅ Lagebild selbst verbessern** (eigene Sitzung, PR im Lagebild-Repo): Hintergrund mit zweiter Quelle,
  Format `fokus` für große Enthüllungen, Sonnet 5.5 für Auswahl und Faktencheck, neue Einblendungen
  (Zeitleiste, „Wer steht wo“, Ursache-Wirkung) als Erklär-Animationen statt Videoclips. Datenschema 3, nur
  zusätzliche Felder; Cortex zeigt sie schon an, wenn sie kommen.

Umgesetzt in Cortex:

- `packages/lagebild`: Folgen laden (täglicher Lauf auf GitHub Pages, sonst `folgen/` im Repo, sonst Demo),
  Schema 2 und 3 nachsichtig prüfen, Artikeltext aus HTML lesen, Zwischenspeicher 10 min. `CORTEX_LAGEBILD=mock`
  für Tests (erfundene Folge).
- „Folge jetzt starten“ löst den Workflow `update.yml` im Lagebild-Repo aus (nur nach Rückfrage, über die
  gh-Anmeldung).

Offen:

- **LB4 💡 Dein Schritt:** eigener Claude-Schlüssel für Lagebild als Secret `ANTHROPIC_API_KEY` im Lagebild-Repo
  (Settings → Secrets → Actions). Erst dann gibt es tägliche Folgen. (Das Verbot von `ANTHROPIC_API_KEY` gilt für
  Cortex und das Terminal, nicht für die Secrets von GitHub Actions.)
- **LB5 ✅ Berichte im Vault** (Gate von Phase 6): eine Notiz pro Lauf unter `outputs/agenten/<agent>/JJJJ-MM-TT.md`
  mit `typ: agentenbericht`, `agent`, `run_at`, `summary`, Quelle. Cortex schreibt sie über `writeNote()` (mit
  Commit), sobald es einen neuen Lauf sieht (Agenten-Screen öffnen reicht). Lagebild nur für echte Folgen, nicht die Demo.
- **LB6 ✅ Agenten-Screen** mit Lagebild und Jobfinder (TT-Automation und ki-agenten-portfolio haben keine
  Workflows, kommen später). Je Agent: letzter Lauf (GitHub Actions), Ergebnis, Bericht, „Starten“ (nach Rückfrage).
- **LB7 ✅ Job-Board**: „Neu“ zeigt Treffer aus `jobs.db` (Branch `state`, ab Score 7, umschaltbar auf ab 5).
  Nur gemerkte Jobs werden Notizen: „Merken“ oder „Beworben“ legt eine Notiz mit `typ: bewerbung` neben die
  vorhandenen Bewerbungen (sonst `projekte/karriere/bewerbungen/`). Ab dann gilt der Status im Vault (gemerkt,
  beworben, gespräch, angebot, absage), änderbar im Board. „Ausblenden“ merkt sich Cortex unter `.cortex/`, der Vault
  bleibt unberührt. Heute zeigt „Bewerbungen“ und „Neue Agentenergebnisse“ jetzt echt.
- **LB8 ✅ KI fragt die Agenten ab**: Werkzeuge `list_jobs`, `agent_status` und `run_agent`. `run_agent` ist nur ein
  Vorschlag; erst der Klick im Chat startet den Workflow. Stellenanzeigen gelten als fremder Text.
- **LB9 ✅ Lagebild-PR** ([nilsvonchossy-arch/Lagebild#1](https://github.com/nilsvonchossy-arch/Lagebild/pull/1)):
  Schema 3 passt zu Cortex (Format `fokus`, `background`, `timeline`, `actors`, `chain`, Quelle je Fakt als Index).
- **LB10 ✅ Player als Teil von Cortex** (Wunsch 6.11.: „wie eine Applikation, nicht wie eine integrierte“; Repo
  durfte kopiert werden). Vorher lud ein iframe die Lagebild-Seite von GitHub Pages; dort gibt es ohne Tageslauf keine
  Daten, die Grafiken fehlten. Jetzt steckt der Player-Code (Stand 2ea6d43, mit den Erklär-Grafiken aus Lagebild#1) in
  `apps/web/src/lagebild-app/`: Globus mit Satellitenbild, Kamerafahrten, Untertitel, Karte, Zahl am Pin, Zeitleiste,
  „Wer steht wo“, Ursache-Wirkung, Vergleich, Termin, Archivbilder, Märkte, Systemstimme oder Audiodatei. Die Folge
  kommt aus Cortex (dieselbe wie in den Karten darunter). Texturen und Weltkarte liegen unter `public/lagebild/`.
  - Look: Geist-Schrift und Lavendel wie Cortex, Rahmen als Cortex-Karte, Übersicht schon im Server-HTML.
  - Verbunden mit der Seite: Die laufende Meldung ist darunter markiert („Läuft gerade“), Tippen auf die Karte im Player
    hält an und springt zur Meldung. Großansicht über der ganzen App (Esc schließt); auf dem Handy öffnet Abspielen sie
    von selbst, wie ein Video-Player.
  - Weggelassen: Themen-Editor, Archiv (Cortex hat die Tage oben), Service Worker, GitHub-Token.
  - Ladezeit: Der Globus zeichnet laufend und bremste die Seite stark (Lighthouse: Blockierzeit 8–27 s). Jetzt startet
    er erst bei der ersten Bewegung, Taste oder Berührung, spätestens nach 4 s; bis dahin steht dieselbe Übersicht als
    HTML da. Außerhalb des Bildes zeichnet er nicht. Lighthouse `/lagebild` danach 80–97 (vorher 83–87), größter
    Inhalt nach 0,9 s statt 3,7 s, 391 KB beim Start.
  - Pflege: Ändert sich der Player im Lagebild-Repo, die Dateien neu kopieren. Eigene Anpassungen nur in `mount.ts`,
    am Ende von `lagebild.css` und an markierten Stellen (`$` sucht nur im Player, `Globe.destroy()`, Weltkarte aus
    `public/`). Die Stylesheet-Eingrenzung unter `.lb` macht ein kleines Skript (Selektoren mit `.lb` davor,
    Keyframes mit `lb-`).
- **LB11 💡** Den Player als gemeinsames Paket führen (eine Quelle für Lagebild-App und Cortex), statt zu kopieren.
  Lohnt sich, wenn sich der Player oft ändert.

Lighthouse (Handy, Demo-Vault, 6.11.): Agenten 92 (vorher 87–89; Zod lag im Browser-Paket, jetzt
`@cortex/agents/types` und `@cortex/lagebild/labels` ohne Zod, 187 → 165 KB JS), Märkte 90–92, Heute 89–90,
Lagebild 83–87. Die Werte schwanken je Lauf stark (M12); Lagebild bleibt knapp unter 90 (größter Inhalt ist die erste
Meldung, sie kommt erst mit ihrer Karte).

Adapter (A1) steckt in Cortex (`packages/agents/src/registry.ts`, Felder wie `cortex.agent.json`), weil die
Agenten-Repos dafür nicht geändert werden müssen. Eine `cortex.agent.json` in jedem Repo bleibt als spätere Option.

## 15. Phase 7: Stimme, Stufe 1 (6.11.2026)

Wunsch des Nutzers (6.11.): Schlüssel erst ganz am Ende einrichten, bis dahin ohne weiterbauen. Deshalb jetzt Stufe 1
(Web Speech API, braucht keinen Schlüssel); Stufe 2 mit Streaming-Anbietern kommt zusammen mit den Schlüsseln.

Umgesetzt:

- **ST1 ✅ Schnittstellen** `SpeechToText` und `TextToSpeech` in `packages/voice` (ohne Abhängigkeiten, auch im
  Browser). Stufe 1 setzt sie mit der Web Speech API um (`apps/web/src/lib/voice/web-speech.ts`), die Tests mit einer
  gespielten Stimme (`fake.ts`, nur mit `localStorage` „cortex-voice-provider“ = „fake“).
- **ST2 ✅ Bedienung im KI-Dock:** Mikrofon halten = Push-to-talk (Loslassen schickt ab), antippen = zuhören bis zur
  ersten Pause, Freisprechen = Gespräch ohne Klicks. Esc oder der Stopp-Knopf unterbricht sofort (Vorlesen und Anfrage).
  Im Freisprech-Modus unterbricht auch Dazwischenreden; das Echo der eigenen Stimme wird erkannt und ignoriert
  (`isBargeIn`: Stoppwort oder mindestens zwei Wörter, die nicht im Vorgelesenen stehen).
- **ST3 ✅ Satzweise vorlesen:** Der Antwortstrom geht durch `SentenceStream`. Jeder fertige Satz geht sofort an die
  Stimme, Markdown, Wikilinks und Links werden zu lesbarem Text, Tabellen und Code fallen weg. Kein Satzende nach
  Zahlen („6. November“) oder Abkürzungen („z. B.“); der erste Satz wird nach spätestens 90 Zeichen an einer Pause
  getrennt, damit die erste Silbe schnell kommt.
- **ST4 ✅ KI im Sprachmodus:** Die Frage trägt `ui.voice`. Der Systemtext (Abschnitt `<stimme>`) verlangt kurze,
  ganze Sätze ohne Listen und Links, erst einen kurzen Satz, dann Werkzeuge; Details auf die Bühne. Aufwand `low`
  statt `medium` für eine schnellere erste Silbe.
- **ST5 ✅ Latenz und Debug-Overlay:** Jede gesprochene Frage misst Ende der Frage → abgeschickt → erster Text →
  erster Satz → erste Silbe. Anzeige unten links (Einstellungen im Dock oder Befehlspalette „Latenz-Anzeige“),
  grün bis 1,5 s.
- **ST6 ✅ Einstellungen** im Dock: Vorlesestimme (Gerätestimmen zuerst, Online-Stimmen markiert), Tempo, Probe
  hören, Latenz-Anzeige. Gespeichert nur im Browser des Geräts.

Hinweise und Vorschläge:

- **ST7 💡 Datenschutz Stufe 1:** Chrome und Edge schicken die Aufnahme zur Erkennung an ihren Dienst (Google bzw.
  Microsoft), Safari an Apple. Cortex nutzt die Erkennung auf dem Gerät, wenn der Browser sie anbietet
  (`processLocally`), und sagt das in den Einstellungen. Vorlesen nutzt Gerätestimmen; Online-Stimmen (z. B. Edge
  „Natural“) klingen besser, schicken aber den Antworttext an Microsoft. Steht so in den Einstellungen.
- **ST8 🟡 Stufe 2 (mit den Schlüsseln am Ende):** Streaming-Erkennung und Stimme bei Anbietern deiner Wahl (Plan:
  z. B. Deepgram und ElevenLabs). Dafür braucht es erst A4 (eigener Prozess für WebSockets); Stufe 1 läuft komplett
  im Browser und braucht ihn nicht. Entscheidung offen: welche Anbieter.
- **ST9 🟡 Gate-Abnahme mit echter KI:** 1,5 s bis zur ersten Silbe lässt sich erst mit `CORTEX_CLAUDE_KEY` messen
  (mit der Test-KI kommt die erste Silbe sofort). Am Ende zusammen mit den Schlüsseln, Overlay zeigt die Werte.
- **ST10 💡 Tastenkürzel für Push-to-talk** (z. B. Leertaste halten, solange kein Feld den Fokus hat). Noch nicht
  gebaut, weil Leertaste sonst Knöpfe auslöst.
- **ST11 💡 Mikrofon auf iPad und Handy** braucht HTTPS (Phase 8, A6). Bis dahin nur am PC (localhost).
