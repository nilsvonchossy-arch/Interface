# Cortex auf Windows einrichten

Etwa 15 Minuten. Alle Befehle in **PowerShell** (Start → „PowerShell“ tippen). Cortex liest den Vault nur und
schreibt nur über eigene Funktionen mit Git-Historie hinein. Ohne Claude-Schlüssel verlässt nichts den PC. Mit
Schlüssel (ab Phase 4) gehen deine Fragen und die Notizen, die die KI dafür liest, an die Claude-API.

## 1. Werkzeuge installieren (einmalig)

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
```

PowerShell danach **schließen und neu öffnen**, dann:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
npm install -g pnpm@10.28.0
node -v
```

`node -v` muss v22.22 oder höher zeigen (v24 und v26 passen). pnpm in genau der Version aus `package.json`
(`packageManager`), sonst bricht `pnpm install` mit „Failed to switch pnpm“ ab. Die erste Zeile erlaubt PowerShell, `npm` und `pnpm` zu
starten; ohne sie kommt „Die Ausführung von Skripts ist auf diesem System deaktiviert“.

## 2. Vault in Dropbox offline halten

Im Explorer den Vault-Ordner in Dropbox rechtsklicken → **„Offline verfügbar machen“**. Sonst liegen Notizen nur
als Platzhalter auf der Platte und Cortex sieht sie nicht.

Den Pfad kopieren: Ordner mit **Umschalt + Rechtsklick** → „Als Pfad kopieren“.

## 3. Code holen (nicht in den Dropbox-Ordner)

```powershell
mkdir $HOME\Code
cd $HOME\Code
git clone https://github.com/nilsvonchossy-arch/Interface.git
cd Interface
git config core.autocrlf false
```

Für die GitHub-Anmeldung vorher `winget install --id GitHub.cli -e` und `gh auth login --web`. Welcher Branch der
neueste ist, steht in [UEBERGABE.md](UEBERGABE.md) (`git checkout <branch>`). `core.autocrlf false` verhindert,
dass Git für Windows die Zeilenenden umschreibt.

Den Code nicht in Dropbox legen: `node_modules` hat zehntausende Dateien und würde Dropbox lahmlegen.

## 4. Vault eintragen

```powershell
Copy-Item .env.example .env
notepad .env
```

In der Zeile `VAULT_PATH` den kopierten Pfad eintragen, mit **Schrägstrichen nach vorn** und in
**Anführungszeichen**, zum Beispiel:

```
VAULT_PATH="C:/Users/Nils/Dropbox/Obsidian/Mein Vault"
```

Speichern, Notepad schließen.

## 5. Starten

```powershell
pnpm install --ignore-scripts
pnpm rebuild esbuild sharp unrs-resolver
pnpm dev
```

`--ignore-scripts`: `better-sqlite3` bringt das fertige Windows-Paket schon mit, würde ohne den Schalter aber
Python und C++-Werkzeuge zum Kompilieren verlangen. Die zweite Zeile baut die übrigen Pakete, die ein
Installationsskript brauchen.

Im Browser **http://localhost:3000** öffnen. Fragt die Windows-Firewall nach Node.js: „Private Netzwerke“ erlauben
oder abbrechen, localhost funktioniert in beiden Fällen. Beenden mit `Strg + C` im PowerShell-Fenster.

## 6. Prüfen (Gate von Phase 0 mit dem echten Vault)

1. Im Brain stehen oben die Zahl der Notizen und offenen Aufgaben.
2. In Obsidian eine Notiz ändern oder anlegen: Sie erscheint im Brain ohne Neuladen und leuchtet kurz auf.
3. Unter „Ohne Typ“ und „Aufräumen“ siehst du, wie viele Notizen noch keinen `type:` haben. Das ordnen wir in Phase 2.

## 7. GitHub und Kalender (ab Phase 3)

- **Kalender:** nichts zu tun. Cortex liest den Kalender, den dein Gehirn unter `outputs/kalender/` als `.ics` ablegt
  (immer die neueste Fassung), und die Fristen aus deinen Aufgaben.
- **GitHub:** Ist `gh auth login` erledigt, nutzt Cortex diese Anmeldung. Sicherer ist ein eigenes Token, das nur
  lesen darf:
  1. github.com → rechts oben dein Bild → **Settings** → ganz unten **Developer settings** → **Personal access
     tokens** → **Fine-grained tokens** → **Generate new token**.
  2. Name „Cortex“, Ablauf z. B. 1 Jahr, **Repository access: All repositories**.
  3. Unter **Repository permissions**: **Contents**, **Issues**, **Metadata** und **Pull requests** jeweils auf
     **Read-only**. Sonst nichts.
  4. **Generate token**, den Code kopieren und in `.env` als `CORTEX_GITHUB_TOKEN=…` eintragen, `pnpm dev` neu
     starten.

## 8. KI im Dock (ab Phase 4)

Der KI-Dock braucht einen eigenen API-Schlüssel. Claude Code läuft weiter über dein Abo, der Schlüssel ist nur für
Cortex.

1. **console.anthropic.com** öffnen und anmelden (eigenes Konto für die API, mit Zahlungsmittel).
2. **Settings → Limits**: ein Ausgabelimit setzen, z. B. 10 $ im Monat. Eine Frage kostet grob 1 bis 5 Cent.
3. **API Keys → Create Key**, Name „Cortex“. Den Schlüssel (beginnt mit `sk-ant-`) kopieren.
4. In `.env` eintragen: `CORTEX_CLAUDE_KEY=sk-ant-…`. **Nicht** als `ANTHROPIC_API_KEY`, sonst rechnet auch
   Claude Code darüber ab.
5. Cortex neu starten (`pnpm cortex`). Im Dock steht dann kein Schlüssel-Hinweis mehr.

Was die KI darf: alles im Index lesen (nicht `me/privat/` und was sonst in `.cortexignore` steht), Seiten öffnen,
neue Notizen in `00_inbox/` anlegen. Abhaken und neue Aufgaben erscheinen als Vorschlag, den du mit **Ausführen**
bestätigst. Jede Änderung landet mit Commit in `.cortex-history/`. Der Chatverlauf bleibt in `.cortex/`.

## Wenn etwas hakt

| Meldung | Lösung |
|---|---|
| „Ausführung von Skripts … deaktiviert“ | Schritt 1, `Set-ExecutionPolicy …` |
| `node` oder `pnpm` nicht gefunden | PowerShell neu öffnen; sonst Windows neu anmelden |
| Fehler bei `better-sqlite3` während `pnpm install` („find Python“) | Schritt 5: `pnpm install --ignore-scripts` |
| Seite lädt im Dev-Modus ständig neu oder hängt | `pnpm dev` beenden (`Strg + C`), Ordner `appsweb.next` löschen, `pnpm dev` neu starten, im Browser `Strg + F5` |
| `pnpm e2e` findet keinen Browser | einmalig `pnpm --filter @cortex/web exec playwright install chromium` |
| „Vault nicht gefunden“ in Cortex | Pfad in `.env` prüfen (Schrägstriche nach vorn, Anführungszeichen), `pnpm dev` neu starten |
| KI-Dock: „Kein Claude-Schlüssel“ | Schritt 8; nach dem Eintragen Cortex neu starten |
| KI-Dock: „Schlüssel wird nicht angenommen“ | Schlüssel in der Console prüfen (nicht widerrufen, Limit nicht erreicht) |
| Notizen fehlen oder kommen nicht live | Vault-Ordner in Dropbox „offline verfügbar“; sonst `CORTEX_WATCH_POLLING=1` in `.env` |

Ab dem zweiten Mal reicht: PowerShell öffnen, `cd $HOME\Code\Interface`, dann **`pnpm cortex`**. Das baut Cortex
einmal (etwa eine Minute) und startet es stabil und schnell auf http://localhost:3000. Nach einem Update wieder
`pnpm cortex`; ohne Update reicht `pnpm cortex --start`. `pnpm dev` ist nur zum Entwickeln gedacht.

Ab Phase 2 schreibt Cortex in den Vault, wenn du in Cortex etwas tust (eine Aufgabe abhaken). Jede Änderung landet
als Git-Commit in `.cortex-history\` im Code-Ordner. Diesen Ordner nicht löschen: Daraus lässt sich jede Änderung
zurückholen.
