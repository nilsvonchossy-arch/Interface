'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface IndicatorBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** false bis zur ersten Messung (Server-HTML kennt keine Positionen). */
  ready: boolean;
  /** false bei der ersten Messung und bei Größenänderung: dann ohne Übergang setzen. */
  animate: boolean;
}

/**
 * Misst das aktive Element in einem Container, damit ein einzelner Indikator per CSS-Übergang dorthin gleiten
 * kann (Vorlage 3: „sonst per transform: translateY(...)“, 420 ms Expo-Kurve). CSS-Übergänge lassen sich mitten
 * in der Bewegung umlenken: Schnelles Durchklicken springt nicht.
 */
export function useIndicator(
  container: RefObject<HTMLElement | null>,
  selector: string,
  activeKey: string | undefined,
): IndicatorBox {
  const [box, setBox] = useState<IndicatorBox>({ x: 0, y: 0, width: 0, height: 0, ready: false, animate: false });
  const measured = useRef(false);

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const measure = (animate: boolean) => {
      const el = activeKey ? root.querySelector<HTMLElement>(selector) : null;
      if (!el) return setBox((b) => ({ ...b, ready: false }));
      const r = root.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      // scrollLeft/-Top: Der Indikator liegt im scrollenden Container und scrollt mit dem Inhalt mit.
      setBox({
        x: e.left - r.left + root.scrollLeft,
        y: e.top - r.top + root.scrollTop,
        width: e.width,
        height: e.height,
        ready: true,
        animate,
      });
    };
    measure(measured.current);
    measured.current = true;
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(root);
    return () => ro.disconnect();
  }, [container, selector, activeKey]);

  return box;
}
