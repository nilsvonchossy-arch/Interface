// Bewegungs-Tokens für motion/react. CSS-Gegenstücke stehen in globals.css (--duration-*, --ease-out-quint).
import type { Transition, Variants } from 'motion/react';

export const spring = {
  /** Kleine Elemente: Chips, Knöpfe, Paletten. */
  snappy: { type: 'spring', stiffness: 520, damping: 38, mass: 0.8 },
  /** Flächen: KI-Dock, Sidebar, Karten. */
  gentle: { type: 'spring', stiffness: 260, damping: 32 },
  /** Große Wege, z. B. Karten auf der Bühne. */
  soft: { type: 'spring', stiffness: 160, damping: 26 },
} satisfies Record<string, Transition>;

export const duration = { fast: 0.12, base: 0.2, slow: 0.32 } as const;

/** Inhalt einer Seite gleitet beim Öffnen leicht herein. */
export const pageEnter: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { ...spring.gentle, staggerChildren: 0.04 } },
};

/** Für Karten in einer Liste, zusammen mit pageEnter als Eltern-Variante. */
export const itemEnter: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: spring.gentle },
};
