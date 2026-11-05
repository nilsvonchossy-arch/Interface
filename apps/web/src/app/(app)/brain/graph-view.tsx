'use client';

// Wissensgraph aus den Vault-Links. Wird erst geladen, wenn jemand die Graph-Ansicht öffnet (next/dynamic).
// Das Layout wird einmal berechnet (d3-force, 300 Schritte) und dann still gezeichnet: keine Dauer-Animation,
// gut für Akku und für „Bewegung reduzieren“. Verschieben per Ziehen, Zoomen per Mausrad, Klick öffnet die Notiz.

import type { GraphData } from '@cortex/vault';
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationNodeDatum } from 'd3-force';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PillTabs } from '@/components/ui/pill-tabs';
import { typeLabel } from '@/lib/format';
import { useVaultData } from '@/lib/use-vault-data';

interface Node extends SimulationNodeDatum {
  path: string;
  title: string;
  type: string | null;
  degree: number;
  r: number;
}
interface Edge {
  source: Node;
  target: Node;
}

const TYPE_VARS: Record<string, string> = {
  project: '--type-project',
  goal: '--type-goal',
  course: '--type-course',
  daily: '--type-daily',
  'agent-report': '--type-agent',
  job: '--type-job',
  note: '--type-note',
};

function layout(data: GraphData, onlyLinked: boolean): { nodes: Node[]; edges: Edge[] } {
  const raw = onlyLinked ? data.nodes.filter((n) => n.degree > 0) : data.nodes;
  const nodes: Node[] = raw.map((n, i) => {
    // Startpunkte auf einer Spirale: gleiches Ergebnis bei jedem Laden.
    const a = i * 2.399963;
    const d = 8 * Math.sqrt(i);
    return { ...n, r: 3 + Math.sqrt(n.degree) * 1.7, x: Math.cos(a) * d, y: Math.sin(a) * d };
  });
  const byPath = new Map(nodes.map((n) => [n.path, n]));
  const edges: Edge[] = [];
  for (const e of data.edges) {
    const s = byPath.get(e.source);
    const t = byPath.get(e.target);
    if (s && t) edges.push({ source: s, target: t });
  }
  forceSimulation(nodes)
    .force('link', forceLink<Node, Edge>(edges).distance(34).strength(0.4))
    .force('charge', forceManyBody<Node>().strength(-55).distanceMax(400))
    .force(
      'collide',
      forceCollide<Node>((n) => n.r + 2),
    )
    .force('center', forceCenter(0, 0))
    .stop()
    .tick(300);
  return { nodes, edges };
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
}

export function GraphView({ onSelect }: { onSelect: (path: string) => void }) {
  const { data } = useVaultData<GraphData | null>('/api/views/graph', null);
  const [onlyLinked, setOnlyLinked] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, k: 1 });
  const hover = useRef<Node | null>(null);
  const [hoverTitle, setHoverTitle] = useState<{ title: string; type: string | null; x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [theme, setTheme] = useState(0);

  const graph = useMemo(() => (data ? layout(data, onlyLinked) : null), [data, onlyLinked]);

  // Größe und Themenwechsel beobachten
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    const mo = new MutationObserver(() => setTheme((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  const fit = useCallback(() => {
    if (!graph || graph.nodes.length === 0 || !size.w) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x! - n.r);
      minY = Math.min(minY, n.y! - n.r);
      maxX = Math.max(maxX, n.x! + n.r);
      maxY = Math.max(maxY, n.y! + n.r);
    }
    const pad = 32;
    const k = Math.min(3, (size.w - pad * 2) / Math.max(1, maxX - minX), (size.h - pad * 2) / Math.max(1, maxY - minY));
    view.current = { k, x: size.w / 2 - ((minX + maxX) / 2) * k, y: size.h / 2 - ((minY + maxY) / 2) * k };
  }, [graph, size]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !graph || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(size.w * dpr)) canvas.width = Math.round(size.w * dpr);
    if (canvas.height !== Math.round(size.h * dpr)) canvas.height = Math.round(size.h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y, k } = view.current;
    const colors = Object.fromEntries(Object.entries(TYPE_VARS).map(([t, v]) => [t, cssVar(v)]));
    const none = cssVar('--type-none');
    const line = cssVar('--line-strong');
    const fg = cssVar('--fg-2');
    const surface = cssVar('--surface');
    const h = hover.current;
    const neighbours = new Set<Node>();
    if (h)
      for (const e of graph.edges)
        if (e.source === h) neighbours.add(e.target);
        else if (e.target === h) neighbours.add(e.source);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.translate(x, y);
    ctx.scale(k, k);

    ctx.lineWidth = 1 / k;
    ctx.strokeStyle = line;
    ctx.globalAlpha = h ? 0.25 : 0.7;
    ctx.beginPath();
    for (const e of graph.edges) {
      ctx.moveTo(e.source.x!, e.source.y!);
      ctx.lineTo(e.target.x!, e.target.y!);
    }
    ctx.stroke();
    if (h) {
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.6 / k;
      ctx.strokeStyle = colors[h.type ?? ''] ?? none;
      ctx.beginPath();
      for (const e of graph.edges) {
        if (e.source !== h && e.target !== h) continue;
        ctx.moveTo(e.source.x!, e.source.y!);
        ctx.lineTo(e.target.x!, e.target.y!);
      }
      ctx.stroke();
    }

    for (const n of graph.nodes) {
      ctx.globalAlpha = h && n !== h && !neighbours.has(n) ? 0.3 : 1;
      ctx.fillStyle = colors[n.type ?? ''] ?? none;
      ctx.beginPath();
      ctx.arc(n.x!, n.y!, n.r, 0, Math.PI * 2);
      ctx.fill();
      if (n === h) {
        ctx.lineWidth = 2 / k;
        ctx.strokeStyle = surface;
        ctx.stroke();
      }
    }

    // Beschriftung: Knoten mit den meisten Verbindungen zuerst, ohne Überlappung (in Bildschirm-Pixeln).
    // Beim Hover nur der Knoten und seine Nachbarn.
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.font = `${12 / k}px Geist, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const candidates = (h ? [h, ...neighbours] : [...graph.nodes]).sort((a, b) =>
      a === h ? -1 : b === h ? 1 : b.degree - a.degree,
    );
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const limit = h ? 30 : Math.round(12 * Math.max(1, k));
    for (const n of candidates) {
      if (taken.length >= limit) break;
      const label = n.title.length > 38 ? `${n.title.slice(0, 36)}…` : n.title;
      const w = ctx.measureText(label).width * k;
      const sx = n.x! * k + x;
      const sy = (n.y! + n.r) * k + y + 12;
      const box = { x0: sx - w / 2 - 3, y0: sy - 11, x1: sx + w / 2 + 3, y1: sy + 3 };
      if (taken.some((t) => box.x0 < t.x1 && box.x1 > t.x0 && box.y0 < t.y1 && box.y1 > t.y0)) continue;
      taken.push(box);
      // Rand in Kartenfarbe, damit die Schrift über Punkten und Linien lesbar bleibt.
      ctx.lineWidth = 3 / k;
      ctx.strokeStyle = surface;
      ctx.lineJoin = 'round';
      ctx.strokeText(label, n.x!, n.y! + n.r + 12 / k);
      ctx.fillText(label, n.x!, n.y! + n.r + 12 / k);
    }
  }, [graph, size]);

  // Neu einpassen, wenn sich Daten oder Größe ändern; zeichnen, wenn sich das Thema ändert.
  useEffect(() => {
    fit();
    draw();
  }, [fit, draw]);
  useEffect(() => draw(), [theme, draw]);

  const nodeAt = (px: number, py: number): Node | null => {
    if (!graph) return null;
    const { x, y, k } = view.current;
    const gx = (px - x) / k;
    const gy = (py - y) / k;
    let best: Node | null = null;
    let bestD = Infinity;
    for (const n of graph.nodes) {
      const d = Math.hypot(n.x! - gx, n.y! - gy);
      if (d < Math.max(n.r + 3, 8 / k) && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  };

  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, vx: view.current.x, vy: view.current.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const d = drag.current;
    if (d) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 4) d.moved = true;
      if (d.moved) {
        view.current = { ...view.current, x: d.vx + dx, y: d.vy + dy };
        draw();
        return;
      }
    }
    const n = nodeAt(e.clientX - rect.left, e.clientY - rect.top);
    if (n !== hover.current) {
      hover.current = n;
      setHoverTitle(n ? { title: n.title, type: n.type, x: e.clientX - rect.left, y: e.clientY - rect.top } : null);
      e.currentTarget.style.cursor = n ? 'pointer' : 'grab';
      draw();
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const n = nodeAt(e.clientX - rect.left, e.clientY - rect.top);
      if (n) onSelect(n.path);
    }
  };

  const zoom = useCallback(
    (factor: number, cx = size.w / 2, cy = size.h / 2) => {
      const v = view.current;
      const k = Math.min(8, Math.max(0.15, v.k * factor));
      const f = k / v.k;
      view.current = { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
      draw();
    },
    [draw, size],
  );

  // Mausrad: nicht passiv registrieren, sonst scrollt die Seite mit.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoom]);

  const isolated = data ? data.nodes.filter((n) => n.degree === 0).length : 0;
  const types = graph
    ? [...new Set(graph.nodes.map((n) => n.type ?? ''))].sort((a, b) => (TYPE_VARS[a] ? 0 : 1) - (TYPE_VARS[b] ? 0 : 1))
    : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-2">
        <PillTabs
          label="Knoten"
          value={onlyLinked ? 'linked' : 'all'}
          onChange={(v) => setOnlyLinked(v === 'linked')}
          options={[
            { value: 'linked', label: 'Verknüpfte', count: data ? data.nodes.length - isolated : undefined },
            { value: 'all', label: 'Alle', count: data?.nodes.length },
          ]}
        />
        <p className="text-xs text-fg-3" data-testid="graph-summary">
          {graph ? `${graph.nodes.length} Notizen · ${graph.edges.length} Verbindungen` : 'Lädt …'}
        </p>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Verkleinern" onClick={() => zoom(1 / 1.3)}>
            <Minus />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Vergrößern" onClick={() => zoom(1.3)}>
            <Plus />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Einpassen"
            onClick={() => {
              fit();
              draw();
            }}
          >
            <Maximize2 />
          </Button>
        </div>
      </div>
      <div ref={wrapRef} className="relative min-h-[22rem] flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            graph ? `Wissensgraph: ${graph.nodes.length} Notizen, ${graph.edges.length} Verbindungen` : 'Wissensgraph lädt'
          }
          className="absolute inset-0 size-full cursor-grab touch-none"
          style={{ width: size.w, height: size.h }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => {
            if (hover.current) {
              hover.current = null;
              setHoverTitle(null);
              draw();
            }
          }}
          data-testid="graph-canvas"
        />
        {hoverTitle && (
          <div
            className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg bg-ink px-2.5 py-1.5 text-xs text-ink-fg"
            style={{ left: hoverTitle.x, top: hoverTitle.y }}
          >
            <span className="block font-medium">{hoverTitle.title}</span>
            <span className="opacity-70">{typeLabel(hoverTitle.type)}</span>
          </div>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-2 pb-4 text-xs text-fg-2" aria-label="Legende">
        {types.map((t) => (
          <li key={t || 'none'} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: `var(${TYPE_VARS[t] ?? '--type-none'})` }} />
            {typeLabel(t || null)}
          </li>
        ))}
      </ul>
    </div>
  );
}
