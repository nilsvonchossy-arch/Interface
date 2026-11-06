'use client';

// Agenten (Phase 6): eine Karte je Agent (letzter Lauf, Ergebnis, Starten) und das Job-Board des Jobfinders.
// Neu = Treffer aus jobs.db; Merken legt eine Bewerbungsnotiz an, ab dann gilt der Status im Vault.

import type { AgentStatus, BoardCard, BoardColumn } from '@cortex/agents/types';
import { BOARD_COLUMNS, COLUMN_LABEL } from '@cortex/agents/types';
import { ArrowUpRight, Bot, Briefcase, EyeOff, FileText, Play, Star } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { PillTabs } from '@/components/ui/pill-tabs';
import { brainHref } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useVaultEvent } from '@/lib/vault-events';

interface Data {
  agents: AgentStatus[];
  board: BoardCard[];
}

const WORK_MODEL: Record<string, string> = { hybrid: 'Hybrid', remote: 'Remote', vor_ort: 'Vor Ort', 'vor Ort': 'Vor Ort' };

const ago = (iso: string) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 60) return `vor ${Math.max(1, min)} Min.`;
  if (min < 48 * 60) return `vor ${Math.round(min / 60)} Std.`;
  return `vor ${Math.round(min / 1440)} Tagen`;
};

export function AgentsView({ initialAgents, initialBoard }: { initialAgents: AgentStatus[] | null; initialBoard: BoardCard[] | null }) {
  const [data, setData] = useState<Data | null>(initialAgents && initialBoard ? { agents: initialAgents, board: initialBoard } : null);
  const [min, setMin] = useState('7');
  const [error, setError] = useState<string | null>(null);

  const load = async (m = min) => {
    try {
      const res = await fetch(`/api/agents?min=${m}`, { cache: 'no-store' });
      const d = (await res.json()) as Data & { error?: string };
      if (!res.ok) throw new Error(d.error ?? `Fehler ${res.status}`);
      setData({ agents: d.agents, board: d.board });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  // Beim Öffnen einmal frisch laden (schreibt dabei fehlende Berichte), danach bei Änderungen im Vault
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim ersten Anzeigen
  }, []);
  useVaultEvent((e) => {
    if (e.kind === 'upsert' || e.kind === 'remove') void load();
  });

  const fresh = data?.board.filter((c) => c.column === 'new').length ?? 0;

  return (
    <PageScroll className="space-y-5">
      <PageHeader title="Agenten" subtitle={data ? `${data.agents.length} Agenten · ${fresh} neue Jobs` : 'Agenten werden geladen …'} />
      {error && !data && (
        <Card index={0}>
          <CardContent className="py-8 text-center text-sm text-fg-3">{error}</CardContent>
        </Card>
      )}
      <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        {(data?.agents ?? []).map((a, i) => (
          <AgentCard key={a.id} agent={a} index={i} />
        ))}
        {!data &&
          [0, 1].map((i) => <div key={i} className="h-64 animate-pulse rounded-card bg-surface/60" aria-hidden />)}
      </div>

      {data && (
        <Card index={3} aria-label="Job-Board" id="jobs" data-testid="job-board">
          <CardHeader>
            <CardTitle>
              <Briefcase /> Job-Board
            </CardTitle>
            <CardAction>
              <PillTabs
                label="Schwelle"
                value={min}
                onChange={(v) => {
                  setMin(v);
                  void load(v);
                }}
                options={[
                  { value: '7', label: 'ab 7' },
                  { value: '5', label: 'ab 5' },
                ]}
              />
            </CardAction>
          </CardHeader>
          <CardContent className="pt-2 pb-5">
            <div className="-mx-2 flex gap-3 overflow-x-auto px-2 pb-2">
              {BOARD_COLUMNS.map((col) => (
                <Lane key={col} column={col} cards={data.board.filter((c) => c.column === col)} onChange={() => void load()} />
              ))}
            </div>
            <p className="mt-2 text-xs text-fg-3">
              „Neu“ kommt aus dem Jobfinder (jobs.db). Merken legt eine Bewerbungsnotiz im Vault an; der Status lebt dann dort.
            </p>
          </CardContent>
        </Card>
      )}
    </PageScroll>
  );
}

function AgentCard({ agent: a, index }: { agent: AgentStatus; index: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (!window.confirm(`${a.name} jetzt starten? Der Lauf läuft bei GitHub und kann einige Minuten bis Stunden dauern.`)) return;
    setBusy(true);
    const res = await fetch('/api/agents/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: a.id }),
    }).catch(() => null);
    const d = res ? ((await res.json()) as { message?: string; error?: string }) : { error: 'Keine Verbindung' };
    setMsg(d.message ?? d.error ?? null);
    setBusy(false);
  };
  const run = a.lastRun;
  const tone = !run ? 'neutral' : run.status !== 'completed' ? 'info' : run.conclusion === 'success' ? 'success' : 'danger';
  const runLabel = !run ? 'kein Lauf bekannt' : run.status !== 'completed' ? 'läuft' : run.conclusion === 'success' ? 'erfolgreich' : 'fehlgeschlagen';

  return (
    <Card index={index} aria-label={a.name} data-testid="agent-card" data-agent={a.id}>
      <CardHeader className="items-start">
        <div className="min-w-0 flex-1">
          <CardTitle>
            <Bot /> {a.name}
          </CardTitle>
          <p className="mt-1 text-xs text-fg-3">{a.description}</p>
        </div>
        <CardAction>
          <Chip tone={tone}>
            {runLabel}
            {run && ` · ${ago(run.createdAt)}`}
          </Chip>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 pt-2 pb-5">
        <p className="text-sm font-medium">{a.summary}</p>
        {a.items.length > 0 && (
          <ul className="space-y-1.5">
            {a.items.map((it, i) => (
              <li key={`${it.title}-${i}`} className="flex items-center gap-2 rounded-tile bg-surface-2 px-3 py-2 text-sm">
                {it.score !== undefined && <ScoreBadge score={it.score} />}
                <span className="min-w-0 flex-1 truncate">{it.title}</span>
                <span className="shrink-0 truncate text-xs text-fg-3">{it.meta}</span>
              </li>
            ))}
          </ul>
        )}
        {a.problem && (
          <p className="rounded-tile bg-[#f7e7c6] px-3 py-2 text-xs text-warning-fg dark:bg-warning/15" role="note">
            {a.problem}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void start()} disabled={busy}>
            <Play /> Starten
          </Button>
          {a.page && (
            <Button size="sm" variant="ghost" asChild>
              <Link href={a.id === 'jobfinder' ? '#jobs' : a.page}>
                Ergebnisse <ArrowUpRight />
              </Link>
            </Button>
          )}
          {a.report && (
            <Button size="sm" variant="ghost" asChild>
              <Link href={brainHref(a.report)}>
                <FileText /> Bericht im Vault
              </Link>
            </Button>
          )}
          {a.schedule && <span className="ml-auto text-xs text-fg-3">{a.schedule}</span>}
        </div>
        {msg && (
          <p className="text-xs text-fg-3" role="status">
            {msg}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <span
      className={cn(
        'tabular flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        score >= 8 ? 'bg-mint text-success-fg dark:bg-success/20' : score >= 7 ? 'bg-sky text-info-fg dark:bg-info-fg/20' : 'bg-surface text-fg-2',
      )}
      aria-label={`Score ${score} von 10`}
    >
      {score}
    </span>
  );
}

function Lane({ column, cards, onChange }: { column: BoardColumn; cards: BoardCard[]; onChange: () => void }) {
  return (
    <section className="w-72 shrink-0 space-y-2" aria-label={`${COLUMN_LABEL[column]}, ${cards.length}`} data-testid={`lane-${column}`}>
      <p className="flex items-center gap-2 px-1 text-xs font-semibold text-fg-2">
        {COLUMN_LABEL[column]} <span className="tabular rounded-full bg-surface-2 px-1.5 text-[11px] text-fg-3">{cards.length}</span>
      </p>
      <ul className="space-y-2">
        {cards.map((c, i) => (
          <JobCard key={c.id} card={c} index={i} onChange={onChange} />
        ))}
        {cards.length === 0 && <li className="rounded-tile border border-dashed border-line px-3 py-4 text-center text-xs text-fg-3">leer</li>}
      </ul>
    </section>
  );
}

const STATUS_OPTIONS: Exclude<BoardColumn, 'new'>[] = ['saved', 'applied', 'interview', 'offer', 'rejected'];

function JobCard({ card: c, index, onChange }: { card: BoardCard; index: number; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const post = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    const res = await fetch('/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(
      () => null,
    );
    if (!res?.ok) setErr(((await res?.json().catch(() => ({}))) as { error?: string } | undefined)?.error ?? 'Fehler');
    setBusy(false);
    onChange();
  };

  return (
    <li
      className={cn('stage-in space-y-2 rounded-tile bg-surface-2 p-3', busy && 'opacity-60')}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      data-testid="job-card"
      data-job={c.id}
    >
      <div className="flex items-start gap-2">
        {c.score !== null && <ScoreBadge score={c.score} />}
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug font-medium break-words">{c.title}</p>
          <p className="text-xs break-words text-fg-3">
            {[c.company, c.location, c.workModel && c.workModel !== 'unbekannt' ? (WORK_MODEL[c.workModel] ?? c.workModel) : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      {c.reason && (
        <details className="text-xs text-fg-2">
          <summary className="cursor-pointer text-fg-3 select-none">Einschätzung</summary>
          <p className="mt-1 leading-relaxed">{c.reason}</p>
        </details>
      )}
      {(c.skillsMatch.length > 0 || c.skillsMissing.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {c.skillsMatch.slice(0, 4).map((s) => (
            <span key={`m-${s}`} className="rounded-full bg-mint px-2 py-0.5 text-[11px] text-success-fg dark:bg-success/15">
              {s}
            </span>
          ))}
          {c.skillsMissing.slice(0, 3).map((s) => (
            <span key={`f-${s}`} className="rounded-full bg-pink-soft px-2 py-0.5 text-[11px] text-danger-fg dark:bg-danger/15">
              {s}
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {c.column === 'new' ? (
          <>
            <Button size="xs" disabled={busy} onClick={() => void post({ op: 'save', key: c.id })}>
              <Star /> Merken
            </Button>
            <Button size="xs" variant="outline" disabled={busy} onClick={() => void post({ op: 'save', key: c.id, status: 'applied' })}>
              Beworben
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={busy}
              aria-label={`${c.title} ausblenden`}
              onClick={() => void post({ op: 'hide', key: c.id })}
            >
              <EyeOff />
            </Button>
          </>
        ) : (
          <>
            <label className="sr-only" htmlFor={`status-${c.id}`}>
              Status von {c.title}
            </label>
            <select
              id={`status-${c.id}`}
              value={c.column}
              disabled={busy}
              onChange={(e) => void post({ op: 'status', path: c.note, status: e.target.value })}
              className="h-7 rounded-full bg-surface px-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-lavender-ink/50"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {COLUMN_LABEL[s]}
                </option>
              ))}
            </select>
            {c.note && (
              <Link href={brainHref(c.note)} className="text-xs text-fg-3 hover:text-fg">
                Notiz
              </Link>
            )}
          </>
        )}
        {c.url && (
          <a href={c.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-0.5 text-xs text-fg-3 hover:text-fg">
            Anzeige <ArrowUpRight className="size-3" aria-hidden />
          </a>
        )}
      </div>
      {err && (
        <p className="text-xs text-danger-fg" role="alert">
          {err}
        </p>
      )}
    </li>
  );
}
