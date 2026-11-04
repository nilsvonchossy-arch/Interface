# Cortex – Bauplan fürs persönliche Brain-Interface

Stand: 4. November 2026 · Autor: Nils VC

> Übertragung des PDF-Bauplans als Markdown, damit jede Claude-Code-Sitzung ihn lesen kann.
> Der Plan ist ein Blueprint: Vorschläge, Korrekturen und Ideen stehen getrennt in
> [IDEEN.md](IDEEN.md). Was dort übernommen wird, wird hier nachgetragen.

## Vision

Cortex ist ein persönliches Betriebssystem im Browser: Dein Obsidian-Vault ist das Gedächtnis, eine
KI sieht alles, was du siehst, und zeigt dir per Text oder Stimme live Charts, Bilder und Videos.

Leitprinzipien:

- **Vault = Wahrheit.** Markdown und Frontmatter bleiben das einzige Datenmodell. Datenbanken sind nur
  ein neu aufbaubarer Index.
- **Die KI handelt über Tools**, nicht über Freitext: lesen, schreiben, navigieren, visualisieren,
  Agenten starten.
- **Agenten bleiben eigene Repos.** Cortex ruft sie über einen einheitlichen Vertrag auf, statt ihren
  Code zu übernehmen.
- **Jede KI-Änderung ist umkehrbar.** Pro Schreibvorgang entsteht ein Git-Commit im Vault.
- **Design zuerst.** Erst ein Design System, dann die Screens, damit alles aus einem Guss wirkt.

## Entscheidungen und Stack

Gewählt ist, was heute Standard ist und was Claude Code zuverlässig selbst aufbaut und testet. Wo ich
eine Annahme getroffen habe, steht sie unter Offene Fragen.

| Bereich | Wahl | Grund |
|---|---|---|
| Frontend | Next.js (App Router), TypeScript strict, Tailwind CSS, shadcn/ui | Schnellster Weg zu einer Oberfläche, die kommerziell wirkt |
| Animation | Framer Motion | Federphysik, Layout-Übergänge, Chart-Einblendungen |
| Charts | Lightweight Charts für Kurse, visx oder Recharts für den Rest | Börsentaugliche Linien und Kerzen, flexible Standard-Charts |
| State | TanStack Query und Zustand | Serverdaten getrennt vom UI-Zustand |
| Vault-Zugriff | Node-Server liest `VAULT_PATH` direkt von der Platte (gray-matter, chokidar) | Live-Updates ohne Synchronisation |
| Index | SQLite mit FTS5, optional sqlite-vec | Volltext- und Ähnlichkeitssuche, jederzeit neu aufbaubar |
| KI-Kern | Claude über das Claude Agent SDK (TypeScript) | Gleiche Agent-Schleife, Tools, MCP und Subagents wie in Claude Code |
| Modelle | Sonnet-Klasse für Chat und Tools, Haiku-Klasse für Routine, Opus-Klasse für schwere Analysen | Kosten und Tempo steuerbar |
| Stimme | Stufe 1 Web Speech API, Stufe 2 Streaming-STT (z. B. Deepgram) plus TTS (z. B. ElevenLabs) | Sofort startklar, später natürlich und unterbrechbar |
| Marktdaten | yahoo-finance2 zum Start, später Twelve Data oder Finnhub | DAX (`^GDAXI`) ohne Kosten, danach stabile API |
| Kalender und Mail | Google Calendar API, Gmail API (nur lesend) per OAuth | Mail-Zugriff erst nach der Datenschutz-Entscheidung |
| Auth | Auth.js mit GitHub oder Passkey, ein Nutzer | Erst nötig, wenn Cortex nicht mehr nur auf localhost läuft |
| Hosting | Phase 0 bis 7 lokal, danach eigener Server mit dem Vault als privatem Git-Repo | Vault bleibt unter deiner Kontrolle |
| Tests | Vitest, Playwright | Screenshots dienen als Abnahme für UI |

## Architektur

Cortex besteht aus Browser, Server und Quellen. Der Server ist die einzige Stelle, die Vault, Agenten
und externe Dienste anfasst.

```mermaid
flowchart TB
  subgraph Browser
    S[Screens<br/>Heute, Projekte, Ziele, Todos]
    D[KI-Dock<br/>Chat, Stimme, Bestätigungen]
    B[Bühne<br/>Charts, Bilder, Videos live]
  end
  subgraph Server[Cortex-Server]
    K[KI-Kern<br/>Agent SDK, Tools, UI-Kontext]
    V[Vault-Service<br/>Indexer, writeNote, Git-Commits]
    R[Agent-Runner<br/>workflow_dispatch, lokale Läufe]
    C[Konnektoren<br/>Kalender, GitHub, Marktdaten]
  end
  subgraph Quellen
    A[Anthropic API<br/>Claude-Modelle nach Verbrauch]
    O[Obsidian-Vault<br/>Markdown-Dateien, privates Git-Repo]
    G[Agenten-Repos<br/>je Agent ein Repo mit Manifest]
    E[Externe Dienste<br/>Google Calendar, GitHub, Märkte]
  end
  Browser <-->|Streaming: Antworten, Tool-Ergebnisse, Live-Updates| Server
  K <--> V
  R --> V
  V <--> O
  K --> A
  R --> G
  C --> E
```

*Systemarchitektur · 3 Schichten, Vault im Zentrum.* Pfeile zeigen die Aufrufrichtung, Doppelpfeile
Lesen und Schreiben. Der hervorgehobene Weg führt zum Vault: KI-Kern und Agent-Runner schreiben nur
über den Vault-Service, so bleibt der Vault die Wahrheit.

## Datenschicht

Cortex arbeitet mit Typen statt Ordnern: Jede Notiz mit `type:` im Frontmatter wird erkannt, egal wo
sie liegt. So passt sich Cortex deinem bestehenden Vault an, und Phase 0 muss nur deine Ordner auf die
Typen abbilden.

| type | Pflichtfelder | Zweck |
|---|---|---|
| `project` | title, status (idea, active, paused, done), repo (owner/name), next_action, due | Projektkarte, Verknüpfung zu GitHub und Agent |
| `goal` | title, horizon (quarter, year, life), progress (0–100), projects (Links) | Zielbaum |
| `course` | title, semester, ects, grade, deadlines | Uni-Screen |
| `daily` | date, top3 | Tagesansicht und Ziel des Tagesupdate-Agenten |
| `agent-report` | agent, run_at, summary | Ergebnis eines Agentenlaufs |
| `job` | company, role, status (new, applied, interview, offer, rejected), url | Jobfinder-Ergebnisse als Board |
| `note` | tags, links | Wissen: Werte, Bücher, Videos, Gedanken |

Todos bleiben normale Obsidian-Aufgaben in beliebigen Notizen:

```
- [ ] Präsentation vorbereiten 📅 2026-11-12 ⏫ #uni
```

Der Indexer liest den Vault beim Start komplett und danach per Datei-Watcher inkrementell. Fehlt ein
Pflichtfeld, wird die Notiz trotzdem angezeigt und in einer Liste „Aufräumen“ markiert. Nichts wird
abgelehnt.

Schreibregeln:

- Geschrieben wird nur über eine Funktion `writeNote()`: Frontmatter per Zod prüfen, atomar schreiben,
  mit `cortex: <Aktion>` committen.
- Die KI schreibt frei in Inbox und Daily, überall sonst erst nach deiner Bestätigung.
- Eine `.cortexignore` (Syntax wie `.gitignore`) nimmt Notizen aus Index und KI-Kontext heraus.

## Screens

Cortex hat neun Screens, einen festen KI-Dock rechts und eine Befehlspalette (Cmd+K), die überall
funktioniert.

| Screen | Zeigt | Quelle |
|---|---|---|
| Heute | Tagesbriefing, Termine, Top 3, Fokusprojekt, neue Agentenergebnisse | Daily-Note, Kalender, Tasks |
| Projekte | Board und Liste, Detail mit Commits, Issues und zugehörigem Agenten | Vault, GitHub |
| Kalender | Woche und Monat, Termine, Deadlines aus Tasks und Kursen | Google Calendar, Vault |
| Ziele | Zielbaum mit Fortschritt, verknüpfte Projekte und Todos | Vault |
| Todos | Alle Aufgaben aus dem Vault, Filter, Schnelleingabe | Vault |
| Agenten | Karte je Agent mit Status, letztem Lauf, Start-Knopf und Ergebnissen | GitHub, Agent-Berichte |
| Uni | Kurse, Noten, Abgaben | Vault |
| Brain | Graph, Suche, Notizansicht und Editor | Vault |
| Märkte | Watchlist, die die KI auf Zuruf erweitert | Marktdaten |

Sonstiges landet per Tastenkürzel oder Sprache als Notiz in der Inbox und ist ab dann in Brain und
Suche sichtbar.

## KI-Kern

Die KI läuft serverseitig im Claude Agent SDK mit dem Vault als Arbeitsverzeichnis. Die eingebauten
Datei-Schreibtools des SDK sind abgeschaltet, geschrieben wird nur über das Tool `write_note`. Bei
jeder Anfrage bekommt sie den UI-Zustand (aktiver Screen, Auswahl, Filter), das heutige Datum und die
Termine des Tages. Alles Weitere holt sie über Tools.

| Gruppe | Tools |
|---|---|
| Vault | `search_notes`, `read_note`, `write_note`, `append_daily`, `list_tasks`, `create_task`, `complete_task` |
| Kalender | `list_events`, `create_event` |
| Agenten | `list_agents`, `run_agent`, `get_agent_report` |
| GitHub | `repo_status`, `recent_commits`, `list_issues` |
| Daten | `market_quote`, `market_history`, `web_search` |
| Oberfläche | `navigate`, `open_note`, `focus_item`, `show_chart`, `show_table`, `show_kpis`, `show_media`, `show_graph` |

Autonomiestufen:

- **Frei:** lesen, suchen, navigieren, visualisieren, in Inbox und Daily schreiben.
- **Mit Bestätigung** (Chip im Chat): andere Notizen ändern, Termine anlegen, Agenten starten.
- **Nicht vorgesehen:** Löschen und Mails senden. Diese Tools gibt es nicht.

Gedächtnis: Langzeitgedächtnis ist der Vault. Erkenntnisse aus Gesprächen legt die KI als Notiz in der
Inbox ab. Der Chatverlauf liegt in SQLite, ein günstiges Modell fasst ihn am Tagesende in die
Daily-Note zusammen.

Stimme: Push-to-talk und Freisprech-Modus. Die Pipeline läuft als Strom: Mikrofon, Streaming-STT,
Modell, TTS. Die KI fängt an zu sprechen, während das erste Tool läuft, und der Chart baut sich
parallel auf. Unterbrechen stoppt Sprache und Anfrage sofort. Zielwert: erste Silbe unter 1,5 Sekunden
nach dem Ende deiner Frage.

## Live-Visualisierungen

Die KI schreibt keinen UI-Code. Sie ruft Tools wie `show_chart` mit strukturierten Daten auf, der
Server prüft sie gegen ein Zod-Schema, und das Frontend rendert eine fertige, animierte Komponente auf
der „Bühne“ neben dem Chat. Das hält den Look einheitlich und die Oberfläche sicher.

| Tool | Rendert | Beispiel |
|---|---|---|
| `show_chart` | Linie, Kerzen, Balken, Fläche mit Einzeichnen-Animation | DAX der letzten 6 Monate: Linie zeichnet sich ein, Kennzahlen zählen hoch |
| `show_kpis` | Kennzahl-Kacheln mit Trend | Offene Todos, Fortschritt der Quartalsziele |
| `show_table` | Sortierbare Tabelle | Neue Jobs der letzten 7 Tage |
| `show_graph` | Wissensgraph aus Vault-Links | Wie hängen meine Notizen zu einem Thema zusammen |
| `show_media` | Bild, YouTube-Einbettung, lokaler Clip | Erklärvideo zu einem Konzept |
| `show_timeline` | Zeitachse und Gantt | Projektplan bis Semesterende |

Beispiel „Wie steht der DAX?“:

1. `market_history('^GDAXI', '6M')` liefert die Kurse.
2. `show_chart(...)` lässt die Karte auf der Bühne einfahren, die Linie zeichnet sich ein.
3. Gleichzeitig spricht die KI den Kommentar, auf Wunsch mit Vergleichswert wie dem Vorjahr.
4. Mit „Pin“ übernimmst du die Karte ins Dashboard, gespeichert als JSON-Block im Vault.

Später und optional (Phase 8): ein `show_widget`-Fluchtweg für frei erzeugtes HTML in einem
Sandbox-Iframe sowie generierte Erklärvideos, z. B. mit Remotion.

## Agenten-Integration

Jeder Agent behält sein Repo und bekommt eine kleine Datei `cortex.agent.json`, die ihn für Cortex
beschreibt. Cortex startet ihn darüber, liest sein Ergebnis und gibt der KI Zugriff darauf.

Repos auf deinem GitHub-Konto, die dafür infrage kommen:

| Repo | Annahme (bitte prüfen) |
|---|---|
| `nilsvonchossy-arch/Jobfinder` | Jobfinder-Agent |
| `nilsvonchossy-arch/Lagebild` | Tagesupdate-Agent |
| `nilsvonchossy-arch/Posteingang-demo` | Mail- oder Posteingangs-Agent |
| `ki-agenten-portfolio`, `lead-agent`, `-client-onboarding-agent` | Weitere KI-Agenten |
| `TT-Automation` | Automatisierung |
| `Webapp`, `Web-App-auslandssemester` | Eigene Apps, erscheinen als Projekte |

Manifest:

```json
{
  "id": "jobfinder",
  "name": "Jobfinder",
  "runner": "github-actions",
  "entry": "run.yml",
  "output": "reports/latest.md",
  "vault_target": "Agenten/jobfinder/"
}
```

Ablauf eines Laufs:

1. Start per Knopf im Agenten-Screen oder per KI-Tool `run_agent`.
2. Runner `github-actions` löst einen `workflow_dispatch` über die GitHub-API aus und fragt den Status
   ab. Runner `local` startet den Befehl in einem geklonten Repo und streamt die Logs.
3. Der Agent schreibt Markdown mit `type: agent-report`, bei Jobs zusätzlich `type: job`-Notizen.
   Cortex übernimmt sie nach `vault_target` und committet.
4. Agenten-Screen, Heute-Screen und KI sehen das Ergebnis sofort.

Besonderheiten:

- **Jobfinder:** Treffer erscheinen als Board mit Spalten je Status. Die KI kann sie gegen deine
  Bewerbungsziele im Vault bewerten.
- **Tagesupdate:** Schreibt den Abschnitt „Briefing“ in die Daily-Note. Der Heute-Screen zeigt ihn als
  Karten, die KI liest ihn auf Wunsch vor.
- **Umsetzung:** In Phase 6 öffnet Claude Code jedes Repo, liest README und Workflows, ergänzt das
  Manifest und, falls nötig, einen JSON-Ausgabemodus.

## Design

Ziel ist der Eindruck eines kommerziellen Produkts wie Linear oder Raycast: ruhig, schnell, dicht an
Information.

- **Design System zuerst (Phase 1):** Tokens für Farbe, Typografie, Abstand, Radius und Bewegung, dazu
  die Kernkomponenten (Button, Karte, Tabelle, Chip, Dialog, Tabs, Befehlspalette) in Storybook.
- **Look:** Dark-first, eine Akzentfarbe, Inter oder Geist als Schrift, feine 1-px-Ränder statt
  Schatten, Glas-Effekte nur im KI-Dock.
- **Layout:** schmale Sidebar links, Inhalt in der Mitte, KI-Dock rechts (einklappbar), die Bühne als
  Fläche über dem Inhalt.
- **Bewegung:** Framer Motion mit Federn, Übergänge zwischen Screens, Charts zeichnen sich ein.
  `prefers-reduced-motion` wird respektiert.
- **Handy:** responsive plus PWA, Sprache als Haupteingabe.
- **Abnahme:** Playwright-Screenshots (hell und dunkel, Desktop und Handy), axe-Check, Lighthouse ab 90.

## Sicherheit, Datenschutz, Kosten

- **Schlüssel:** API-Keys und OAuth-Tokens liegen nur serverseitig in `.env`, nie im Client und nie im
  Vault.
- **Datenschutz:** Was die KI liest, geht an die Anthropic-API. Noten, Mails und Persönliches sind
  deshalb opt-in über Ordner-Allowlist und `.cortexignore`. Gmail wird erst nach deiner ausdrücklichen
  Freigabe angebunden.
- **Prompt Injection:** Inhalte aus Mails, Webseiten und Agentenberichten gelten als nicht
  vertrauenswürdig. Nach dem Lesen solcher Inhalte verlangt jede schreibende Aktion deine Bestätigung.
- **Umkehrbarkeit:** Der Vault ist ein Git-Repo, jede KI-Änderung ein eigener Commit, im UI gibt es
  einen Rückgängig-Knopf.
- **Zugang:** Auf localhost braucht es keinen Login. Sobald Cortex online geht: Auth.js, ein Nutzer,
  HTTPS, Rate Limits.
- **Kosten:** Die Claude-API wird nach Verbrauch abgerechnet, getrennt vom Claude-Pro-Abo. Prompt
  Caching, kleine Modelle für Routine und ein Ausgabenlimit in der Anthropic Console halten es planbar.
  Für Marktdaten, Stimme und Hosting reichen zum Start meist Gratis-Stufen.

## Roadmap

Neun Phasen. Jede endet an einem Gate, das du in zehn Minuten selbst prüfen kannst, und hat einen
fertigen Prompt für Claude Code. Ablauf je Phase: im Plan-Modus starten, Plan prüfen, ausführen
lassen, Gate abnehmen.

### Phase 0: Fundament

**Gate:** `pnpm dev` zeigt `/brain` mit allen Notizen deines Vaults, und eine Änderung in Obsidian
erscheint ohne Reload.

```
Lies docs/PLAN.md. Setze Phase 0 um: pnpm-Monorepo mit apps/web (Next.js,
TypeScript strict, Tailwind, shadcn/ui) und packages/vault. VAULT_PATH kommt
aus .env. Der Indexer liest Frontmatter (gray-matter), Obsidian-Tasks und
Links in SQLite (FTS5), hält sich per chokidar aktuell und streamt Änderungen
per SSE an die UI. Die Seite /brain listet Notizen live. Lege CLAUDE.md und
.env.example an. Schreibe Vitest-Tests für Parser und Indexer. Ändere den
Vault selbst nicht.
```

### Phase 1: Design System und App-Shell

**Gate:** Heute-Screen mit Mock-Daten in hell und dunkel, Cmd+K, KI-Dock als Platzhalter.
Playwright-Screenshots für Desktop und Handy liegen vor, Lighthouse ab 90.

```
Phase 1 aus docs/PLAN.md. Baue zuerst das Design System (Tokens,
Kernkomponenten, Storybook), dann die App-Shell: Sidebar, KI-Dock als
Platzhalter, Befehlspalette, Heute-Screen mit Mock-Daten. Dark-first,
Referenz Linear und Raycast. Mache Playwright-Screenshots (hell und dunkel,
Desktop und Handy), prüfe sie selbst und verbessere, bis nichts mehr nach
Standard-Template aussieht.
```

### Phase 2: Vault-Module

**Gate:** Projekte, Todos, Ziele, Uni und Brain-Graph zeigen echte Daten. Ein abgehakter Task ändert
die Markdown-Datei und erzeugt einen Git-Commit.

```
Phase 2 aus docs/PLAN.md. Scanne zuerst meinen Vault, schlage das Mapping von
Ordnern auf type vor und warte auf mein OK, bevor du Frontmatter änderst.
Implementiere writeNote() mit Zod-Prüfung, atomarem Schreiben und Commit mit
Präfix cortex:. Baue die Screens Projekte (Board), Todos, Ziele, Uni und
Brain (Graph) auf echten Daten.
```

### Phase 3: Kalender und GitHub

**Gate:** Heute- und Kalender-Screen zeigen echte Termine. Projektkarten zeigen letzte Commits und
offene Issues.

```
Phase 3 aus docs/PLAN.md. Binde Google Calendar per OAuth ein (zunächst nur
lesend), dazu ICS-Import für den Uni-Stundenplan und die GitHub-API für Repo-
Status. Sag mir genau, welche Schritte ich in der Google Cloud Console und
bei GitHub für die Keys machen muss, und baue bis dahin gegen Mocks.
```

### Phase 4: KI-Kern mit Text

**Gate:** Auf „Was steht diese Woche an?“ liest die KI Kalender und Todos über Tools und antwortet mit
Verweisen auf die Notizen. Schreibaktionen erscheinen als Bestätigungs-Chip.

```
Phase 4 aus docs/PLAN.md. Baue eine Server-Route mit dem Claude Agent SDK,
Vault als Arbeitsverzeichnis, und die Tools aus dem Abschnitt KI-Kern als In-
Process-MCP-Server. Der UI-Zustand wird bei jeder Anfrage mitgegeben. Im KI-
Dock: Streaming-Chat, sichtbare Tool-Chips, Bestätigungsfluss nach den
Autonomiestufen, .cortexignore wird respektiert. Teste Tool-Schemas und
Bestätigungslogik.
```

### Phase 5: Live-Visualisierungen

**Gate:** „Wie steht der DAX?“ lässt in unter drei Sekunden einen animierten Chart auf der Bühne
erscheinen. Pin übernimmt ihn ins Dashboard.

```
Phase 5 aus docs/PLAN.md. Baue die Komponenten-Registry mit Zod-Schemas für
show_chart (Lightweight Charts, Einzeichnen-Animation), show_kpis,
show_table, show_graph, show_media und show_timeline. Die Bühne liegt neben
dem Chat, Pin speichert einen JSON-Block im Vault. Marktdaten über yahoo-
finance2 hinter einem Provider-Interface, damit ein Anbieterwechsel leicht
ist. Schreibe einen Playwright-Test: Prompt eingeben, Chart sichtbar.
```

### Phase 6: Agenten

**Gate:** Jobfinder, Tagesupdate und die KI-Agenten starten aus dem Agenten-Screen. Ihre Ergebnisse
landen als Notizen im Vault, und die KI kann sie abfragen.

```
Phase 6 aus docs/PLAN.md. Frage mich zuerst, welches Repo welche Rolle hat.
Definiere das Schema für cortex.agent.json und baue den AgentRunner (github-
actions und local). Gehe meine Agenten-Repos einzeln durch, ergänze Manifest
und JSON-Ausgabemodus jeweils per Pull Request, nie direkt auf main. Baue
Agenten-Screen, Job-Board und Briefing-Karten für den Heute-Screen.
```

### Phase 7: Stimme

**Gate:** Du sprichst eine Frage, die KI antwortet gesprochen innerhalb von 1,5 Sekunden, du kannst sie
unterbrechen, und Visuals erscheinen währenddessen.

```
Phase 7 aus docs/PLAN.md. Baue das Voice-Modul hinter den Interfaces
SpeechToText und TextToSpeech. Stufe 1: Web Speech API. Stufe 2: Streaming-
STT und TTS bei den Anbietern, die ich dir nenne. Push-to-talk, Freisprech-
Modus, Unterbrechen, Text satzweise in die TTS streamen. Miss die Latenz bis
zur ersten Silbe und zeige sie in einem Debug-Overlay.
```

### Phase 8: Politur und Betrieb

**Gate:** Cortex läuft online hinter Login, auf dem Handy als PWA, mit täglichem Vault-Backup und
Fehlermeldungen.

```
Phase 8 aus docs/PLAN.md. PWA, Auth.js für einen Nutzer, Deployment auf einem
eigenen Server per Docker, Vault als privates Git-Repo mit Sync, tägliches
Backup, Fehler-Monitoring. Schreibe eine Playwright-E2E-Suite für die
Kernflüsse. Optional: show_widget in einem Sandbox-Iframe.
```

## Claude-Code-Setup

Dieses Dokument kommt als `docs/PLAN.md` ins Repo (Export als Markdown), damit jede Claude-Code-Sitzung
es lesen kann. Claude Code baut möglichst alles selbst. Dafür braucht es Leitplanken statt
Mikromanagement.

Repo-Struktur:

```
cortex/
  CLAUDE.md
  docs/PLAN.md
  .claude/
    agents/        ui-builder, vault-engineer, qa-reviewer
    commands/      phase.md, gate.md
    settings.json
  apps/web/        Next.js
  packages/vault/  Parser, Indexer, writeNote
  packages/ai/     Tools, Prompts, Agent-SDK-Server
  packages/agents/ Runner und Manifest-Schema
```

Startinhalt für `CLAUDE.md`:

```
# Cortex
Persönliches Brain-Interface. Plan: docs/PLAN.md (gilt vor allem anderen).

## Befehle
pnpm dev | pnpm typecheck | pnpm test | pnpm lint | pnpm e2e

## Regeln
- TypeScript strict, Zod an jeder Grenze (API, Tools, Vault-Schreiben)
- Der Vault ist die Wahrheit: nie direkt in Dateien schreiben, nur über
  writeNote()
- Keine Secrets im Client oder im Vault
- UI nur mit Komponenten aus dem Design System
- Eine Phase pro Branch (phase-N), am Ende ein Pull Request

## Definition of Done
typecheck, lint und Tests grün. Bei UI zusätzlich Playwright-Screenshots
geprüft.
```

Bausteine:

| Baustein | Einsatz |
|---|---|
| Plan-Modus | Jede Phase startet damit. Du prüfst den Plan, dann wird ausgeführt |
| Subagents (`.claude/agents`) | `ui-builder` für Screens und Tokens, `vault-engineer` für Parser, Indexer und Tests, `qa-reviewer` für Playwright, axe und Review mit frischem Kontext |
| Hooks | `PostToolUse`: Prettier und ESLint. `Stop`: typecheck und Tests. `PreToolUse`: blockiert Schreiben in den Vault-Ordner und in `.env` |
| MCP-Server | Playwright für Screenshots und E2E, GitHub für Repos, Issues und Pull Requests |
| Slash-Commands | `/phase N` lädt Prompt und Gate aus PLAN.md, `/gate` führt die Gate-Prüfung aus |
| Git Worktrees | Unabhängige Screens parallel in mehreren Sitzungen |

Arbeitsteilung:

| Claude Code übernimmt | Du lieferst |
|---|---|
| Gesamten Code, Tests, Doku, Pull Requests, Manifeste in den Agenten-Repos, Prüfung der Screenshots | Anthropic-API-Key mit Ausgabenlimit, Google-OAuth-Client, GitHub-Token, Voice-Keys (ab Phase 7), Vault-Pfad, Antworten auf die offenen Fragen, Gate-Abnahme |

## Offene Fragen

1. **Wo läuft Cortex?** Annahme: lokal auf deinem Rechner, Online-Betrieb und Handy erst in Phase 8.
   Sonst plane ich das Hosting früher ein.
2. **Welches Repo ist welcher Agent?** Vor allem Tagesupdate (Lagebild?) und Mail-Agent
   (Posteingang-demo?).
3. **Welche Kalender?** Annahme: Google Calendar plus Uni-Stundenplan als ICS. Gibt es weitere?
4. **Darf die KI Mails und Noten lesen?** Annahme: nein, bis du jede Quelle einzeln freigibst.
5. **Sprache:** Nur Deutsch oder auch Englisch bei Spracheingabe und -ausgabe?
6. **Vault-Struktur:** Gibt es Ordner oder Frontmatter-Konventionen, die unverändert bleiben müssen?
   Phase 2 passt sich an.
7. **Umsetzung:** Annahme: Claude Code setzt den Plan Phase für Phase um, und der KI-Kern nutzt
   dasselbe Agent-SDK. Ist das gemeint?
