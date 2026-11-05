'use client';

// Märkte (Phase 5): Watchlist mit Kursen und Verlauf, großer Chart zum gewählten Wert, Pin auf Heute.
// Kurse kommen über /api/markets (Yahoo über yahoo-finance2, 60 s Zwischenspeicher); die Watchlist liegt im
// Dashboard des Vaults. Die KI erweitert sie auf Zuruf (add_to_watchlist, mit Bestätigung).

import type { ChartSpec } from '@cortex/ai/visuals';
import type { MarketRange, Quote, SymbolHit } from '@cortex/markets/types';
import { CandlestickChart, Plus, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { PillTabs } from '@/components/ui/pill-tabs';
import { KpiTile } from '@/components/visuals/blocks';
import { Chart, Sparkline } from '@/components/visuals/chart';
import { fmtNumber, fmtPercent, unitLabel } from '@/components/visuals/format';
import { pinVisual } from '@/components/visuals/visual-card';
import { cn } from '@/lib/utils';

const RANGES: { value: MarketRange; label: string }[] = [
  { value: '1d', label: 'Heute' },
  { value: '1mo', label: '1 M' },
  { value: '6mo', label: '6 M' },
  { value: '1y', label: '1 J' },
  { value: '5y', label: '5 J' },
];

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Fehler ${res.status}`);
  return data;
}

export function MarketsView({
  initialWatchlist,
  initialQuotes,
  initialChart,
  initialSparks,
  source: initialSource,
  mock,
}: {
  initialWatchlist: string[];
  initialQuotes: Quote[];
  initialChart: ChartSpec | null;
  initialSparks: Record<string, number[]>;
  source: string | null;
  mock: boolean;
}) {
  const [watchlist, setWatchlist] = useState(initialWatchlist);
  const [quotes, setQuotes] = useState<Record<string, Quote>>(() => Object.fromEntries(initialQuotes.map((q) => [q.symbol, q])));
  const [source, setSource] = useState<string | null>(initialSource);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [selected, setSelected] = useState(initialWatchlist[0] ?? '^GDAXI');
  const [range, setRange] = useState<MarketRange>('6mo');
  const [kind, setKind] = useState<'area' | 'candle'>('area');
  const [chart, setChart] = useState<ChartSpec | null>(initialChart);
  const [chartError, setChartError] = useState<string | null>(null);
  const [pinState, setPinState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  // Vom Server mitgegebene Daten nicht gleich noch einmal laden
  const [hadQuotes] = useState(initialQuotes.length > 0);
  const [chartKey, setChartKey] = useState(initialChart ? `${initialWatchlist[0]}:6mo:area` : '');

  // Kurse laden und jede Minute auffrischen, solange die Seite sichtbar ist
  const key = watchlist.join(',');
  useEffect(() => {
    if (!key) return;
    let stop = false;
    const load = () =>
      getJson<{ source: string; quotes: Quote[] }>(`/api/markets?symbols=${encodeURIComponent(key)}`)
        .then((d) => {
          if (stop) return;
          setSource(d.source);
          setQuotes(Object.fromEntries(d.quotes.map((q) => [q.symbol, q])));
          setQuoteError(null);
        })
        .catch((err: unknown) => !stop && setQuoteError(err instanceof Error ? err.message : String(err)));
    const first = hadQuotes && key === initialWatchlist.join(',') ? null : setTimeout(() => void load(), 0);
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), 60_000);
    return () => {
      stop = true;
      if (first) clearTimeout(first);
      clearInterval(t);
    };
  }, [key, hadQuotes, initialWatchlist]);

  useEffect(() => {
    const want = `${selected}:${range}:${kind}`;
    if (want === chartKey) return;
    let stop = false;
    getJson<{ chart: ChartSpec }>(`/api/markets/history?symbol=${encodeURIComponent(selected)}&range=${range}&kind=${kind}`)
      .then((d) => {
        if (stop) return;
        setChart(d.chart);
        setChartKey(want);
        setChartError(null);
        setPinState('idle');
      })
      .catch((err: unknown) => !stop && setChartError(err instanceof Error ? err.message : String(err)));
    return () => {
      stop = true;
    };
  }, [selected, range, kind, chartKey]);

  const saveWatchlist = async (next: string[]) => {
    const before = watchlist;
    setWatchlist(next);
    const res = await fetch('/api/dashboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'watchlist', symbols: next }),
    }).catch(() => null);
    if (!res?.ok) setWatchlist(before);
  };

  const q = quotes[selected];
  const pts = chart?.series?.[0]?.points ?? [];
  const trend = pts.length > 1 ? (pts.at(-1)!.v >= pts[0]!.v ? 'up' : 'down') : null;
  const unit = unitLabel(q?.currency ?? chart?.unit);

  return (
    <PageScroll className="space-y-5">
      <PageHeader title="Märkte" subtitle={`${watchlist.length} Werte${source ? ` · ${source}` : ''}`}>
        {mock && <Chip tone="warning">Testdaten</Chip>}
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-5">
        <Card index={0} className="@4xl:col-span-3" aria-label="Chart" data-testid="market-chart">
          <CardHeader className="items-start pb-1">
            <div className="min-w-0 flex-1">
              <CardTitle className="leading-snug">{q?.name ?? chart?.title ?? selected}</CardTitle>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-fg-3">
                <span>{selected}</span>
                {q?.time && (
                  <span>
                    Stand{' '}
                    {new Intl.DateTimeFormat('de-AT', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(q.time))}
                  </span>
                )}
              </p>
            </div>
            <CardAction>
              <button
                type="button"
                disabled={!chart || pinState === 'busy' || pinState === 'done'}
                onClick={() => {
                  if (!chart) return;
                  setPinState('busy');
                  void pinVisual(chart).then((ok) => setPinState(ok ? 'done' : 'error'));
                }}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  pinState === 'done' ? 'bg-mint text-success-fg dark:bg-success/15' : 'bg-surface-2 text-fg-2 hover:text-fg',
                )}
              >
                {pinState === 'done' ? 'Auf Heute angepinnt' : pinState === 'error' ? 'Nicht angepinnt' : 'Auf Heute anpinnen'}
              </button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-4 pt-2 pb-5">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <p className="tabular text-metric font-semibold tracking-[-0.03em]" data-testid="market-price">
                {q ? fmtNumber(q.price) : '–'}
                {unit && <span className="ml-1.5 text-xl text-fg-2">{unit}</span>}
              </p>
              {q?.changePercent !== null && q?.changePercent !== undefined && (
                <Chip tone={q.changePercent >= 0 ? 'success' : 'danger'} className="mb-2">
                  {fmtPercent(q.changePercent)} heute
                </Chip>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PillTabs label="Zeitraum" value={range} onChange={(v) => setRange(v as MarketRange)} options={RANGES} />
              <PillTabs
                label="Darstellung"
                value={kind}
                onChange={(v) => setKind(v as 'area' | 'candle')}
                options={[
                  { value: 'area', label: 'Fläche' },
                  { value: 'candle', label: 'Kerzen' },
                ]}
              />
            </div>
            {chartError ? (
              <p className="py-16 text-center text-sm text-fg-3">{chartError}</p>
            ) : chart ? (
              <>
                <Chart key={`${selected}:${range}:${kind}`} spec={chart} trend={trend} height={300} />
                {chart.kpis && (
                  <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
                    {chart.kpis.map((k, i) => (
                      <KpiTile key={k.label} item={k} index={i} />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="h-[300px] animate-pulse rounded-tile bg-surface-2" aria-hidden />
            )}
          </CardContent>
        </Card>

        <Card index={1} className="@4xl:col-span-2 @4xl:self-start" aria-label="Watchlist">
          <CardHeader>
            <CardTitle>
              <CandlestickChart /> Watchlist
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-2 pb-5">
            {quoteError && (
              <p className="rounded-tile bg-pink-soft px-3 py-2 text-xs text-danger-fg dark:bg-danger/15" role="alert">
                Kurse gerade nicht abrufbar: {quoteError}
              </p>
            )}
            <ul className="space-y-1" data-testid="watchlist">
              {watchlist.map((symbol) => (
                <WatchRow
                  key={symbol}
                  symbol={symbol}
                  quote={quotes[symbol]}
                  initialSpark={initialSparks[symbol]}
                  active={symbol === selected}
                  onSelect={() => setSelected(symbol)}
                  onRemove={watchlist.length > 1 ? () => void saveWatchlist(watchlist.filter((s) => s !== symbol)) : undefined}
                />
              ))}
            </ul>
            <AddSymbol
              onAdd={(hit) => {
                if (!watchlist.includes(hit.symbol)) void saveWatchlist([...watchlist, hit.symbol]);
                setSelected(hit.symbol);
              }}
            />
            <p className="text-xs text-fg-3">
              Gespeichert im Vault unter outputs/cortex/dashboard.md. Die KI kann Werte vorschlagen („Nimm SAP in die Watchlist“).
            </p>
          </CardContent>
        </Card>
      </div>
    </PageScroll>
  );
}

function WatchRow({
  symbol,
  quote,
  initialSpark,
  active,
  onSelect,
  onRemove,
}: {
  symbol: string;
  quote: Quote | undefined;
  initialSpark: number[] | undefined;
  active: boolean;
  onSelect: () => void;
  onRemove: (() => void) | undefined;
}) {
  const [spark, setSpark] = useState<number[]>(initialSpark ?? []);
  const [loaded] = useState(Boolean(initialSpark?.length));
  useEffect(() => {
    if (loaded) return;
    let stop = false;
    getJson<{ chart: ChartSpec }>(`/api/markets/history?symbol=${encodeURIComponent(symbol)}&range=1mo`)
      .then((d) => !stop && setSpark(d.chart.series?.[0]?.points.map((p) => p.v) ?? []))
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [symbol, loaded]);
  const up = (quote?.changePercent ?? 0) >= 0;

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cn(
          'flex w-full items-center gap-3 rounded-tile px-3 py-2.5 pr-10 text-left transition-colors',
          // Gewählt: Fläche wie beim Hover plus Ring; auf Lavendel hätten Grau und Rot zu wenig Kontrast.
          active ? 'bg-surface-2 ring-2 ring-lavender-ink/60 ring-inset' : 'hover:bg-surface-2',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{quote?.name ?? symbol}</span>
          <span className="block text-xs text-fg-3">{symbol}</span>
        </span>
        <Sparkline values={spark} up={spark.length > 1 ? spark.at(-1)! >= spark[0]! : up} width={64} height={24} />
        <span className="w-24 shrink-0 text-right">
          <span className="tabular block text-sm">{quote ? fmtNumber(quote.price) : '–'}</span>
          {quote?.changePercent !== null && quote?.changePercent !== undefined && (
            <span className={cn('tabular block text-xs', up ? 'text-success-fg' : 'text-danger-fg')}>
              {fmtPercent(quote.changePercent)}
            </span>
          )}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${quote?.name ?? symbol} aus der Watchlist nehmen`}
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-fg-3 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-surface hover:text-fg focus-visible:opacity-100"
        >
          <X className="size-3.5" />
        </button>
      )}
    </li>
  );
}

function AddSymbol({ onAdd }: { onAdd: (hit: SymbolHit) => void }) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SymbolHit[] | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (query.trim().length < 2) return;
    setBusy(true);
    try {
      setHits((await getJson<{ hits: SymbolHit[] }>(`/api/markets/search?q=${encodeURIComponent(query.trim())}`)).hits);
    } catch {
      setHits([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <label htmlFor="markt-suche" className="sr-only">
          Wert suchen
        </label>
        <Input
          id="markt-suche"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHits(null);
          }}
          placeholder="Wert suchen, z. B. Siemens"
          className="h-9"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={busy || query.trim().length < 2}
          aria-label="Suche starten"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-2 transition-colors hover:text-fg disabled:opacity-45"
        >
          <Search className="size-4" />
        </button>
      </form>
      {hits && (
        <ul className="space-y-1" aria-label="Suchergebnisse">
          {hits.length === 0 && <li className="px-3 text-xs text-fg-3">Nichts gefunden.</li>}
          {hits.map((h) => (
            <li key={h.symbol}>
              <button
                type="button"
                onClick={() => {
                  onAdd(h);
                  setHits(null);
                  setQuery('');
                }}
                className="flex w-full items-center gap-2 rounded-tile px-3 py-2 text-left text-sm hover:bg-surface-2"
              >
                <Plus className="size-3.5 shrink-0 text-fg-3" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{h.name}</span>
                <span className="text-xs text-fg-3">
                  {h.symbol}
                  {h.exchange ? ` · ${h.exchange}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
