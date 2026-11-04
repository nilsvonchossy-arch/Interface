'use client';

import { useEffect, useRef } from 'react';
import { easeOutExpo, timing } from '@/design/motion';

/**
 * Zahl, die von 0 hochzählt (1,1 s, stark abbremsend), sobald ihr Karteninhalt eingeblendet wird.
 * Server und erstes Rendern zeigen den Endwert (richtig ohne JavaScript und für Screenreader).
 * Ist die Einblendung schon vorbei (spätes Laden) oder Bewegung reduziert, bleibt der Endwert stehen.
 */
export function CountUp({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const format = (n: number) =>
    prefix +
    new Intl.NumberFormat('de-AT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n) +
    suffix;

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = el.closest<HTMLElement>('.reveal-in-card, .reveal, .reveal-surface');
    const anim = host?.getAnimations().find((a) => a.playState === 'running' || a.pending);
    if (host && !anim) return; // Einblendung vorbei: Endwert bleibt

    let delay = 0;
    if (anim) {
      const d = getComputedStyle(host!).animationDelay.split(',')[0]?.trim() ?? '0s';
      const delayMs = d.endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000;
      delay = Math.max(0, delayMs - Number(anim.currentTime ?? 0));
    }

    const fmt = new Intl.NumberFormat('de-AT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    // Denselben Textknoten umschreiben statt ihn zu ersetzen: Ein neuer Knoten pro Schritt würde der Browser
    // jedes Mal als neues „größtes Element“ (LCP) melden und die Ladezeit-Messung bis zum Ende verschieben.
    const node = el.firstChild instanceof Text ? el.firstChild : el.appendChild(document.createTextNode(''));
    const show = (n: number) => {
      node.nodeValue = prefix + fmt.format(n) + suffix;
    };
    show(0);
    let raf = 0;
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / timing.countUp);
      show(value * easeOutExpo(t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => (raf = requestAnimationFrame(step)), delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      show(value);
    };
  }, [value, decimals, prefix, suffix]);

  return (
    <span ref={ref} className={className ? `tabular ${className}` : 'tabular'}>
      {format(value)}
    </span>
  );
}
