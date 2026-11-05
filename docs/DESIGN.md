# Cortex Design

Look, Bewegung und Regeln der Oberfläche. Grundlage ist die Design-Vorlage „Dashboard V18“ (PDF vom
Nutzer, 4.11.2026). Lebende Übersicht in der App: `/design`. Werte im Code: `apps/web/src/app/globals.css`
(Tokens, Choreografie) und `apps/web/src/design/motion.ts` (Zeitwerte für JavaScript).

## Look

| Rolle | Hell | Dunkel | Einsatz |
|---|---|---|---|
| `bg` | `#ECE7ED` | `#121015` | warmes Lila-Grau hinter allem |
| `surface` | `#FFFCFF` | `#1B1820` | Karten |
| `surface-2` | `#F6F2F7` | `#24202A` | Innenflächen: Eingaben, Kacheln |
| `ink` | `#17131A` | `#09080B` | Sidebar, dunkle Akzentkarte, Primär-Knöpfe, aktive Pills |
| `fg` / `fg-2` / `fg-3` | `#1B1720` / `#4E4754` / `#6B6471` | `#F3EFF5` / `#CBC4D0` / `#A59DAB` | Text, sekundär, Meta |
| `lavender` / `-soft` / `-ink` | `#C4B8E8` / `#CDC6EC` / `#6E5FB8` | angepasst | Akzent, aktiver Kreis, Icons auf Lavendel |
| `accent-fg` | `#5D4FA8` | `#C9BEF0` | Akzent als Textfarbe |
| `pink`, `mint`, `sky` | `#F4C9EA`, `#D4E5D6`, `#DCE4FD` | dunkle Tönungen | Kacheln, Balken |

- **Abweichungen von der Vorlage, wegen Lesbarkeit:** Meta-Text `#6B6471` statt `#8C8592`, weil der helle Ton
  nur 3,5:1 auf Karten erreichte. Akzent als Text `#5D4FA8`, Text auf dem Lavendel-Knopf `#3F3480`. Jede Textfarbe
  hat mindestens 4,5:1, hell und dunkel.
- **Banner:** `linear-gradient(90deg, #C4B9E6, #D3C2EC 55%, #F3C6E9)`. Die Blüte der Vorlage ist durch weiche
  Verläufe ersetzt.
- **Form:** Karten Radius 24 und Padding 24, Kacheln 18, Knöpfe, Pills und Sidebar voll gerundet. Keine Linien auf
  Karten, Schatten höchstens `0 1px 2px rgb(40 20 60 / .04)`.
- **Schrift:** Geist. Seitentitel 40/600/−0,025em, Kartentitel 18/600, Kennzahlen 46/600/−0,03em mit
  `tabular-nums`, Text 14, Meta 12, Badges 11. Zahlen im deutschen Format.
- **Kleinteile:** Typ-Badge (Ink-Pill, 11 px), Pill-Tabs (gleitende Ink-Pill), Primär-Knopf (Ink, 40 px, Icon links),
  Sekundär-Knopf (Lavendel), dunkle Akzentkarte mit weißer Pill-Zeile, Wochenleiste mit hoher Ink-Pill für heute.
- **Dunkel:** sinngemäß übertragen. Primär-Knopf und aktive Pills dort in Lavendel mit Ink-Schrift, weil Ink auf
  dunklem Grund verschwindet.

## Sidebar

Schwebende Ink-Pill, 72 px breit, 24 px Abstand zum Rand. Oben das Logo mit Punkt für die Live-Verbindung,
darunter die neun Screens, unten Suche, KI, Hell/Dunkel und Styleguide (kein Logout: Cortex hat keine Anmeldung).

- Inaktiv weiß 55 %, Hover weiß 90 % mit Kreis `white/8` (150 ms), aktiv Lavendel-soft-Kreis (48 px) mit Ink-Icon.
- Notch: Halbkreis 11 × 24 px außerhalb der Pill, 6 px Abstand. In Dunkel Lavendel statt Ink.
- Kreis und Notch sind je ein Element und gleiten per `translate` (420 ms, `cubic-bezier(0.16, 1, 0.3, 1)`).
  Gemessen: 81 % des Weges nach 110 ms, Ziel nach ~400 ms, kein Überschwingen. Der Indikator springt schon beim
  Klick los, nicht erst, wenn die neue Seite da ist.
- Tooltip: Ink-Pill rechts der Sidebar, 12 px, Radius 8, sofort beim Hover, 140 ms.
- Handy: dieselbe Pill quer unten, Lavendel-Kreis gleitet, KI-Knopf in der Mitte.

## Bewegung

| Token | Wert |
|---|---|
| Standard-Kurve | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Expo-Kurve (Sidebar, Count-up, Balken) | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Abgang | 80 ms, nur Deckkraft |
| Element-Enter | 550 ms, y 12 px, Blur 10 px (Kartenfläche 6 px) |
| Versatz Elemente / Wörter / Balken | 60 / 70 / 50 ms |
| Karteninhalt | 120 ms nach der Fläche |
| Count-up / Balken | 1100 / 700 ms |
| Indikator | 420 ms Expo-Kurve |
| Tooltip | 140 ms |

- **Seitenwechsel:** Alter Inhalt in 80 ms weg. Die neue Seite ist durch Vorab-Laden (`<Link prefetch>`) nach etwa
  90 ms im Browser. Titel ab ~100 ms Wort für Wort scharf, erste Kartenflächen ab ~120 ms, Inhalte 120 ms nach ihrer
  Fläche, Count-ups und Balken laufen bis ~1,2 s.
- **Intro (nur beim ersten Laden):** Hintergrund blendet ein, Sidebar wächst von oben (`scaleY .2→1`, 650 ms), Icons von
  oben nach unten (40 ms Versatz), Flächen ab 300 ms, Überschrift ab 700 ms, Indikator ploppt bei 1200 ms auf.
  Abweichung seit 5.11. (IDEEN.md M11): Im Intro kommt der Karteninhalt mit seiner Fläche statt 120 ms danach.
- **Umsetzung:** Choreografie per CSS-Klassen (`.reveal`, `.reveal-surface`, `.reveal-in-card`, `.reveal-word`,
  `.grow-x/-y`, `.draw-ring`), Reihenfolge über `--i` (Karte), `--j` (Inhalt), `--w` (Wort), `--k` (Balken). Läuft ohne
  JavaScript und ist flüssiger unter Last. Nur `transform`, `opacity`, `filter`. Fill-Mode `backwards`, damit nach dem
  Ende kein `filter` am Element hängt.
- **Bewegung reduzieren:** kein Blur, kein Versatz, nur 150 ms Deckkraft, Zahlen sofort am Endwert.
- **Keine Animation:** Befehlspalette (per Tastatur ständig benutzt) und Listen-Einträge.

## Regeln aus den Design-Skills

taste-skill, impeccable.style, Emil Kowalski. Übernommen, soweit sie der Vorlage nicht widersprechen:

- Keine Großbuchstaben-Labels über Überschriften, keine pulsierenden Status-Punkte, keine Glas-Flächen.
- Vorher festgelegte Bewegung per CSS, Übergänge (unterbrechbar) statt Keyframes für Indikatoren.
- Druck-Feedback `scale(0.97)`, nie aus `scale(0)` einblenden.
- Kontrast mindestens 4,5:1, auch für Meta-Text.
