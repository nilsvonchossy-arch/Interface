'use client';

// Eigener Chart im Look von Cortex (Entscheidung 5.11. statt Lightweight Charts): Linie, Fläche, Balken, Kerzen.
// Die Linie zeichnet sich ein (Clip-Rechteck mit scaleX, .chart-reveal), Balken wachsen (.chart-bar).
// x-Achse nach Index statt nach Zeit, damit Wochenenden bei Kursen keine Lücken reißen.

import type { ChartSpec } from '@cortex/ai';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { axisLabel, fmtNumber, pointLabel, spanDays, unitLabel } from './format';

const COLORS = ['var(--lavender-ink)', 'var(--info-fg)', 'var(--success-fg)', 'var(--warning-fg)'];
const PAD = { top: 10, right: 56, bottom: 24, left: 4 };

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** „Schöne“ Teilstriche für die y-Achse */
function ticks(min: number, max: number, count = 4): number[] {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(v);
  return out;
}

export function Chart({ spec, height = 240, trend }: { spec: ChartSpec; height?: number; trend?: 'up' | 'down' | null }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const clip = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);

  const candles = spec.kind === 'candle' ? (spec.candles ?? []) : [];
  const series = spec.series ?? (candles.length ? [{ name: spec.title, points: candles.map((c) => ({ t: c.t, v: c.c })) }] : []);
  const n = Math.max(...series.map((s) => s.points.length), candles.length, 0);
  const labels = (candles.length ? candles.map((c) => c.t) : series[0]?.points.map((p) => p.t)) ?? [];
  const span = spanDays(labels[0], labels.at(-1));

  const values = candles.length ? candles.flatMap((c) => [c.h, c.l]) : series.flatMap((s) => s.points.map((p) => p.v));
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (spec.kind === 'bar') min = Math.min(0, min);
  const pad = (max - min) * 0.08 || Math.abs(max) * 0.05 || 1;
  if (spec.kind !== 'bar') min -= pad;
  max += pad;

  const w = Math.max(width, 120);
  const plotW = w - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const xBar = (i: number) => PAD.left + ((i + 0.5) / n) * plotW;
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * plotH;
  const yTicks = ticks(min, max);
  const xTickIdx = n > 1 ? [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1] : [0];

  // Eine Kursreihe: Farbe nach Richtung
  const single = series.length === 1 && spec.source;
  const color = (k: number) =>
    single && trend ? (trend === 'up' ? 'var(--success-fg)' : 'var(--danger-fg)') : (COLORS[k % COLORS.length] ?? COLORS[0]!);

  const linePath = (pts: { v: number }[]) =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const unit = unitLabel(spec.unit);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = spec.kind === 'bar' ? Math.floor(((px - PAD.left) / plotW) * n) : Math.round(((px - PAD.left) / plotW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const first = series[0]?.points[0]?.v;
  const last = series[0]?.points.at(-1)?.v;
  const summary =
    first !== undefined && last !== undefined
      ? `${spec.title}: von ${fmtNumber(first)} auf ${fmtNumber(last)}${unit ? ` ${unit}` : ''}, Hoch ${fmtNumber(Math.max(...values))}, Tief ${fmtNumber(Math.min(...values))}`
      : spec.title;

  const hx = hover === null ? null : spec.kind === 'bar' ? xBar(hover) : x(hover);

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg
          width={w}
          height={height}
          role="img"
          aria-label={summary}
          className="block touch-pan-y overflow-visible"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id={clip}>
              <rect className="chart-reveal" x={0} y={0} width={w} height={height} />
            </clipPath>
            {series.map((_, k) => (
              <linearGradient key={k} id={`${clip}-g${k}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color(k)} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color(k)} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>

          {/* Gitter und y-Achse rechts */}
          {yTicks.map((v) => (
            <g key={v} aria-hidden>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="2 4" />
              <text x={w - PAD.right + 8} y={y(v)} dy="0.32em" className="fill-fg-3 text-[10px] tabular-nums">
                {fmtNumber(v, decimalsTick(yTicks))}
              </text>
            </g>
          ))}
          {xTickIdx.map((i, k) =>
            labels[i] ? (
              <text
                key={`${i}-${k}`}
                x={spec.kind === 'bar' ? xBar(i) : x(i)}
                y={height - 6}
                textAnchor={
                  k === 0 && spec.kind !== 'bar' ? 'start' : k === xTickIdx.length - 1 && spec.kind !== 'bar' ? 'end' : 'middle'
                }
                className="fill-fg-3 text-[10px]"
                aria-hidden
              >
                {axisLabel(labels[i], span)}
              </text>
            ) : null,
          )}

          {spec.kind === 'bar' ? (
            <g aria-hidden>
              {series.map((s, k) => {
                const bw = Math.max(2, Math.min(28, (plotW / n) * (0.7 / series.length)));
                return s.points.map((p, i) => {
                  const top = y(Math.max(p.v, 0));
                  const bottom = y(Math.min(p.v, 0));
                  return (
                    <rect
                      key={`${k}-${i}`}
                      className="chart-bar"
                      style={{ '--k': i } as React.CSSProperties}
                      x={xBar(i) - (bw * series.length) / 2 + k * bw}
                      y={top}
                      width={bw - 1}
                      height={Math.max(1, bottom - top)}
                      rx={Math.min(6, bw / 2)}
                      fill={color(k)}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  );
                });
              })}
            </g>
          ) : (
            <g clipPath={`url(#${clip})`} aria-hidden>
              {spec.kind === 'candle'
                ? candles.map((c, i) => {
                    const up = c.c >= c.o;
                    const bw = Math.max(1, Math.min(10, (plotW / n) * 0.6));
                    const fill = up ? 'var(--success-fg)' : 'var(--danger-fg)';
                    return (
                      <g key={i}>
                        <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={fill} strokeWidth={1} />
                        <rect
                          x={x(i) - bw / 2}
                          y={y(Math.max(c.o, c.c))}
                          width={bw}
                          height={Math.max(1, Math.abs(y(c.o) - y(c.c)))}
                          fill={fill}
                          rx={1}
                        />
                      </g>
                    );
                  })
                : series.map((s, k) => (
                    <g key={k}>
                      {spec.kind === 'area' && (
                        <path
                          d={`${linePath(s.points)}L${x(s.points.length - 1).toFixed(1)},${PAD.top + plotH}L${x(0).toFixed(1)},${PAD.top + plotH}Z`}
                          fill={`url(#${clip}-g${k})`}
                        />
                      )}
                      <path
                        d={linePath(s.points)}
                        fill="none"
                        stroke={color(k)}
                        strokeWidth={2}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </g>
                  ))}
            </g>
          )}

          {/* Fadenkreuz */}
          {hover !== null && hx !== null && (
            <g aria-hidden>
              <line x1={hx} x2={hx} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--line-strong)" />
              {spec.kind !== 'bar' &&
                series.map((s, k) =>
                  s.points[hover] ? (
                    <circle
                      key={k}
                      cx={hx}
                      cy={y(s.points[hover]!.v)}
                      r={4}
                      fill="var(--surface)"
                      stroke={color(k)}
                      strokeWidth={2}
                    />
                  ) : null,
                )}
            </g>
          )}
        </svg>
      )}

      {hover !== null && hx !== null && (
        <div
          className={cn(
            'pointer-events-none absolute top-1 z-10 rounded-xl bg-ink px-3 py-2 text-xs text-ink-fg shadow-card',
            hx > w / 2 ? '-translate-x-[calc(100%+12px)]' : 'translate-x-3',
          )}
          style={{ left: hx }}
          aria-hidden
        >
          <p className="text-[10px] opacity-75">{labels[hover] ? pointLabel(labels[hover], span) : ''}</p>
          {candles.length && candles[hover] ? (
            <p className="tabular font-medium">
              {fmtNumber(candles[hover].c)} {unit}
              <span className="ml-2 opacity-75">
                H {fmtNumber(candles[hover].h)} · T {fmtNumber(candles[hover].l)}
              </span>
            </p>
          ) : (
            series.map((s, k) =>
              s.points[hover] ? (
                <p key={k} className="tabular flex items-center gap-1.5 font-medium whitespace-nowrap">
                  {series.length > 1 && <span className="size-2 rounded-full" style={{ background: color(k) }} />}
                  {series.length > 1 && <span className="opacity-75">{s.name}</span>}
                  {fmtNumber(s.points[hover]!.v)} {unit}
                </p>
              ) : null,
            )
          )}
        </div>
      )}
    </div>
  );
}

function decimalsTick(t: number[]): number {
  const step = t.length > 1 ? Math.abs(t[1]! - t[0]!) : 1;
  if (step >= 1) return 0;
  return Math.min(4, Math.ceil(-Math.log10(step)));
}

/** Kleiner Verlauf ohne Achsen für die Watchlist */
export function Sparkline({
  values,
  up,
  width = 96,
  height = 32,
}: {
  values: number[];
  up: boolean;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return <span style={{ width, height }} className="inline-block" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const d = values
    .map(
      (v, i) =>
        `${i ? 'L' : 'M'}${((i / (values.length - 1)) * width).toFixed(1)},${(2 + (1 - (v - min) / (max - min || 1)) * (height - 4)).toFixed(1)}`,
    )
    .join('');
  return (
    <svg width={width} height={height} aria-hidden className="shrink-0 overflow-visible">
      <path d={d} fill="none" stroke={up ? 'var(--success-fg)' : 'var(--danger-fg)'} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
