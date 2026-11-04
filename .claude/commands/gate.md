---
description: Prüft das Gate der aktuellen Phase (Checks, Tests, Screenshots) und berichtet ehrlich
---

Prüfe das Gate der Phase, an der gerade gearbeitet wird (Branch-Name `phase-N`, sonst frage nach).

1. Lies das Gate der Phase in `docs/PLAN.md`.
2. Führe aus und notiere die Ergebnisse: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm e2e`, `pnpm build`.
3. Bei UI: Playwright-Screenshots in hell und dunkel, Desktop (1440×900) und Handy (390×844). Sieh sie dir an
   und beschreibe, was nicht nach fertigem Produkt aussieht.
4. Gehe jeden Punkt des Gates einzeln durch: erfüllt, nicht erfüllt oder nur teilweise, mit Beleg.
5. Sag mir, wie ich das Gate selbst in zehn Minuten prüfe (konkrete Klicks und Befehle).
6. Nichts schönreden: Schlägt etwas fehl, zeige die Ausgabe.
