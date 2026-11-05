'use client';

// Bühne (PLAN.md, Live-Visualisierungen): Karten, die die KI zeigt. Ein Zustand für die ganze App; die Komponente
// selbst wird erst geladen, wenn die erste Karte kommt (next/dynamic in der App-Shell).

import type { Visual } from '@cortex/ai/visuals';
import { createStore, useStore } from 'zustand';

interface StageState {
  items: Visual[];
  open: boolean;
}

export const stageStore = createStore<StageState>()(() => ({ items: [], open: false }));
const MAX = 6;

export function useStage<T>(selector: (s: StageState) => T): T {
  return useStore(stageStore, selector);
}

/** Karte auf die Bühne (neueste oben). Ist sie schon da, rückt sie nach oben. */
export function showOnStage(visual: Visual): void {
  const items = stageStore.getState().items.filter((v) => v.id !== visual.id);
  stageStore.setState({ items: [visual, ...items].slice(0, MAX), open: true });
}

export function removeFromStage(id: string): void {
  const items = stageStore.getState().items.filter((v) => v.id !== id);
  stageStore.setState({ items, open: items.length > 0 && stageStore.getState().open });
}

export function closeStage(): void {
  stageStore.setState({ open: false });
}
