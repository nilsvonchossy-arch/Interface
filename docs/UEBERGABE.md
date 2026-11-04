# Übergabe an die nächste Claude-Code-Sitzung

Stand: 5. November 2026. Bis hier lief Cortex in einer Cloud-Sitzung (ohne Zugriff auf den PC des Nutzers).
Ab jetzt läuft die Arbeit lokal auf dem Windows-PC, weil Phase 2 den echten Vault braucht.

## Stand

| Was | Wo | Status |
|---|---|---|
| Phase 0: Monorepo, Vault-Index, `/brain` live | PR #1 (`phase-0` → `main`) | fertig, Gate mit Demo-Vault grün |
| Phase 1: Design System, App-Shell, Heute-Screen | PR #2 (`phase-1` → `phase-0`) | fertig, Gate geprüft |
| Look und Bewegung nach Design-Vorlage „Dashboard V18“ | in PR #2, Werte in [DESIGN.md](DESIGN.md) | fertig |
| Einrichtung auf Windows | [EINRICHTUNG-WINDOWS.md](EINRICHTUNG-WINDOWS.md) | Anleitung fertig, noch nicht ausgeführt |

- Neuester Stand: Branch `phase-1`. Sind PR #1 und #2 gemerged, ist es `main`.
- Checks zuletzt: typecheck, lint, 31 Vitest-Tests, 20 Playwright-Tests grün; Lighthouse (Handy, Produktions-Build)
  Performance 90–93, sonst 100.
- Unter Windows noch nie gelaufen. Mögliche Stolpersteine: PowerShell-Ausführungsrichtlinie, `better-sqlite3` beim
  Installieren, Dropbox-Dateien nur online.

## Entscheidungen des Nutzers (Kurzfassung, Details in IDEEN.md)

- Vault liegt in **Dropbox**, Obsidian läuft auf iPad und Windows-PC. Der PC läuft meistens.
- Cortex läuft auf dem **Windows-PC**. Zugriff von iPad und Handy erst in Phase 8, Richtung Tailscale (A6).
- Design nach Vorlage „Dashboard V18“: hell als Standard, Lavendel als Akzent, Pill-Sidebar (V1–V7).
- Styleguide-Seite `/design` statt Storybook (A5).
- Claude-Schlüssel ab Phase 4 als `CORTEX_CLAUDE_KEY`, **nie** `ANTHROPIC_API_KEY`.

## Noch offen (vor oder in der jeweiligen Phase klären)

- **Phase 2:** Mapping der Vault-Ordner auf `type` (erst vorschlagen, auf OK warten). D2–D4: Pflichtfelder lockern
  (`repo`, `grade`, `projects`). D10: Git-Historie für `writeNote()` außerhalb von Dropbox (`--separate-git-dir`).
- **Phase 4:** A2 Tool Runner statt Agent SDK, A3 Modellwahl per kleiner Evaluation, A4 eigener Server-Prozess.
- **Phase 6:** A1 Adapter in Cortex statt Manifest-PRs in den Agenten-Repos.
- **A7:** Schutz-Hook (kein Schreiben in `.env` und den echten Vault) ist nicht eingerichtet. Nur auf ausdrückliche
  Freigabe des Nutzers anlegen.

## Nächste Schritte

1. Cortex auf dem PC einrichten ([EINRICHTUNG-WINDOWS.md](EINRICHTUNG-WINDOWS.md)) und das Gate von Phase 0 mit dem
   echten Vault prüfen: Zahl der Notizen, „Ohne Typ“, „Aufräumen“, Live-Änderung aus Obsidian.
2. Phase 2 mit `/phase 2`: zuerst Vault scannen und ein Mapping vorschlagen, auf OK warten, dann `writeNote()` und die
   Screens Projekte, Todos, Ziele, Uni, Brain-Graph auf echten Daten.

## Hinweise für die Arbeit

- Inhalte des echten Vaults gehören nie ins Repo, auch nicht in Screenshots oder Tests. `pnpm screens` und `pnpm e2e`
  arbeiten auf einer Kopie des erfundenen Demo-Vaults.
- Im Entwicklungsmodus lädt Next eine Seite beim ersten Aufruf neu. Tests wärmen deshalb auf (`e2e/warmup.ts`).
  Lighthouse nur gegen `pnpm build` und `pnpm start` messen.
- Die Design-Vorlage (PDF) liegt nicht im Repo. Alle Werte stehen in DESIGN.md. Für Arbeit am Look kann der Nutzer das
  PDF in den Chat ziehen.
