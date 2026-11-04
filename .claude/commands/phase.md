---
description: Startet eine Phase aus docs/PLAN.md (Prompt und Gate laden, Plan vorlegen)
argument-hint: <Phasennummer>
---

Starte Phase $ARGUMENTS von Cortex.

1. Lies `CLAUDE.md`, `docs/PLAN.md` (Abschnitt „Phase $ARGUMENTS“ mit Gate und Prompt) und `docs/IDEEN.md`.
   Was in IDEEN.md auf ✅ steht, gilt wie der Plan. 🟡-Vorschläge, die diese Phase betreffen, sprichst du an,
   bevor du baust.
2. Prüfe, ob die Vorgängerphase abgenommen ist (README-Tabelle, letzter Pull Request).
3. Lege einen Branch `phase-$ARGUMENTS` von `main` an.
4. Lege einen Plan vor: Schritte, betroffene Dateien, wie das Gate geprüft wird, offene Fragen an mich.
   Warte auf mein OK, bevor du Code schreibst.
5. Nach der Umsetzung: `/gate`.
