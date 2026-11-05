# Cortex auf Windows einrichten

Etwa 15 Minuten. Alle Befehle in **PowerShell** (Start → „PowerShell“ tippen). Cortex liest den Vault nur und
schreibt nichts hinein. Solange die KI nicht angeschlossen ist (Phase 4), verlässt nichts den PC.

## 1. Werkzeuge installieren (einmalig)

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
```

PowerShell danach **schließen und neu öffnen**, dann:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
npm install -g pnpm@10
node -v
```

`node -v` muss v22.22 oder höher zeigen (v24 passt). Die erste Zeile erlaubt PowerShell, `npm` und `pnpm` zu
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
git checkout phase-1
```

Beim Klonen öffnet sich ein Browserfenster für die GitHub-Anmeldung. `phase-1` ist der neueste Stand, solange
die Pull Requests #1 und #2 nicht gemerged sind; danach reicht `main`.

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
pnpm install
pnpm dev
```

Im Browser **http://localhost:3000** öffnen. Fragt die Windows-Firewall nach Node.js: „Private Netzwerke“ erlauben
oder abbrechen, localhost funktioniert in beiden Fällen. Beenden mit `Strg + C` im PowerShell-Fenster.

## 6. Prüfen (Gate von Phase 0 mit dem echten Vault)

1. Im Brain stehen oben die Zahl der Notizen und offenen Aufgaben.
2. In Obsidian eine Notiz ändern oder anlegen: Sie erscheint im Brain ohne Neuladen und leuchtet kurz auf.
3. Unter „Ohne Typ“ und „Aufräumen“ siehst du, wie viele Notizen noch keinen `type:` haben. Das ordnen wir in Phase 2.

## Wenn etwas hakt

| Meldung | Lösung |
|---|---|
| „Ausführung von Skripts … deaktiviert“ | Schritt 1, `Set-ExecutionPolicy …` |
| `node` oder `pnpm` nicht gefunden | PowerShell neu öffnen; sonst Windows neu anmelden |
| Fehler bei `better-sqlite3` während `pnpm install` | Meldung komplett kopieren und an Claude schicken |
| „Vault nicht gefunden“ in Cortex | Pfad in `.env` prüfen (Schrägstriche nach vorn, Anführungszeichen), `pnpm dev` neu starten |
| Notizen fehlen oder kommen nicht live | Vault-Ordner in Dropbox „offline verfügbar“; sonst `CORTEX_WATCH_POLLING=1` in `.env` |

Ab dem zweiten Mal reicht: PowerShell öffnen, `cd $HOME\Code\Interface`, `pnpm dev`.
