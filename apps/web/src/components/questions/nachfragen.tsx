'use client';

// Nachfragen im Tab (Entscheidung N1: Karte im Tab, kein Pop-up). Das Gehirn fragt, was fehlt: Ergebnis nach
// einer Prüfung, überfällige Aufgaben, stille Projekte, fehlende Angaben. Jede Antwort schreibt mit Commit in den
// Vault; „Später“ fragt morgen wieder, „Nicht mehr fragen“ für immer (gespeichert in .cortex/).

import type { Question, QuestionAction, QuestionInput, QuestionScreen } from '@cortex/vault';
import { ArrowUpRight, CalendarClock, Check, GraduationCap, Hourglass, MessageCircleQuestion, PencilLine } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { brainHref, todayIso } from '@/lib/format';
import { useVaultData } from '@/lib/use-vault-data';
import { cn } from '@/lib/utils';

const VISIBLE = 3;

const ICONS: Record<Question['kind'], React.ReactNode> = {
  result: <GraduationCap />,
  grade: <GraduationCap />,
  overdue: <CalendarClock />,
  stale: <Hourglass />,
  field: <PencilLine />,
};

export function Nachfragen({ screen, initial, index = 0 }: { screen: QuestionScreen; initial: Question[]; index?: number }) {
  const { data } = useVaultData<{ questions: Question[] }>(`/api/questions?screen=${encodeURIComponent(screen)}`, {
    questions: initial,
  });
  const [expanded, setExpanded] = useState(false);
  // Beantwortete oder zurückgestellte Fragen sofort ausblenden, auch bevor die Liste neu geladen ist.
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  // Gerade beantwortete Fragen bleiben stehen, bis ihre Bestätigung zu sehen war: Nach dem Schreiben lädt die
  // Liste neu (Vault-Ereignis) und hätte die Zeile sonst sofort entfernt.
  const [kept, setKept] = useState<{ q: Question; at: number }[]>([]);
  const list = data.questions.filter((q) => !gone.has(q.id));
  for (const k of kept) {
    if (!gone.has(k.q.id) && !list.some((q) => q.id === k.q.id)) list.splice(Math.min(k.at, list.length), 0, k.q);
  }
  if (list.length === 0) return null;
  const shown = expanded ? list : list.slice(0, VISIBLE);

  return (
    <Card index={index} aria-label="Nachfragen" data-testid="questions">
      <CardHeader>
        <CardTitle>
          <MessageCircleQuestion /> Das Gehirn fragt nach
        </CardTitle>
        <CardAction>
          <Chip tone="accent" aria-label={`${list.length} offene Fragen`}>
            {list.length}
          </Chip>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2 pt-3 pb-5">
        <ul className="space-y-2">
          {shown.map((q) => (
            <QuestionRow
              key={q.id}
              q={q}
              onKeep={() => setKept((k) => (k.some((x) => x.q.id === q.id) ? k : [...k, { q, at: list.indexOf(q) }]))}
              onGone={() => setGone((s) => new Set(s).add(q.id))}
            />
          ))}
        </ul>
        {list.length > VISIBLE && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {expanded ? 'Weniger anzeigen' : `Alle ${list.length} Fragen anzeigen`}
          </button>
        )}
      </CardContent>
    </Card>
  );
}

type RowState = { phase: 'idle' | 'busy' | 'done'; message?: string; error?: string };

function QuestionRow({ q, onKeep, onGone }: { q: Question; onKeep: () => void; onGone: () => void }) {
  // Hat die erste Aktion eine Eingabe (Ergebnis, ECTS …), steht das Feld gleich da. Sonst Knöpfe, und eine Aktion
  // mit Eingabe (z. B. „Neue Frist“) klappt ihr Feld erst beim Klick auf.
  const inline = q.actions[0]?.input ? q.actions[0] : null;
  const [open, setOpen] = useState<QuestionAction | null>(inline);
  const [value, setValue] = useState('');
  const [state, setState] = useState<RowState>({ phase: 'idle' });
  const inputId = useId();

  const send = async (action: string, v?: string) => {
    onKeep();
    setState({ phase: 'busy' });
    try {
      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: q.id, action, ...(v !== undefined ? { value: v } : {}) }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setState({ phase: 'idle', error: data.error ?? `Fehler ${res.status}` });
        return;
      }
      setState({ phase: 'done', message: data.message ?? 'Gespeichert' });
      setTimeout(onGone, 1400);
    } catch {
      setState({ phase: 'idle', error: 'Keine Verbindung' });
    }
  };

  const busy = state.phase !== 'idle';

  return (
    <li
      className={cn(
        'rounded-tile bg-surface-2 p-4 transition-[opacity,scale] duration-300 ease-out',
        state.phase === 'done' && 'scale-99 opacity-70',
      )}
      data-testid="question"
      data-kind={q.kind}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-ink [&_svg]:size-4"
          aria-hidden
        >
          {ICONS[q.kind]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium break-words text-fg">{q.title}</p>
          <p className="mt-0.5 text-xs break-words text-fg-3">
            {q.detail} ·{' '}
            <Link href={brainHref(q.path)} className="inline-flex items-center gap-0.5 whitespace-nowrap hover:text-accent-fg">
              Notiz <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          </p>

          {state.phase === 'done' ? (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-success-fg" role="status">
              <Check className="size-3.5" aria-hidden /> {state.message}
            </p>
          ) : (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (open?.input) void send(open.id, value);
              }}
            >
              {open?.input && (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={inputId} className="sr-only">
                    {open.input.label}
                  </label>
                  <AnswerField id={inputId} input={open.input} value={value} onChange={setValue} disabled={busy} />
                  <Button type="submit" size="sm" disabled={busy || !value.trim()}>
                    {open === inline ? open.label : 'Speichern'}
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {q.actions
                  .filter((a) => a !== inline)
                  .map((a, i) =>
                    a.input ? (
                      open !== a && (
                        <Button key={a.id} type="button" size="xs" variant="outline" disabled={busy} onClick={() => setOpen(a)}>
                          {a.label}
                        </Button>
                      )
                    ) : (
                      <Button
                        key={a.id}
                        type="button"
                        size="xs"
                        variant={i === 0 ? 'default' : 'outline'}
                        disabled={busy}
                        onClick={() => void send(a.id)}
                      >
                        {a.label}
                      </Button>
                    ),
                  )}
                <Button type="button" size="xs" variant="ghost" disabled={busy} onClick={() => void send('later')}>
                  Später
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="text-fg-3"
                  disabled={busy}
                  onClick={() => void send('never')}
                >
                  Nicht mehr fragen
                </Button>
              </div>
              {state.error && (
                <p className="text-xs text-danger-fg" role="alert">
                  {state.error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

function AnswerField({
  id,
  input,
  value,
  onChange,
  disabled,
}: {
  id: string;
  input: QuestionInput;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  const base = 'h-9 w-auto min-w-0 flex-1 bg-surface sm:max-w-60';
  if (input.type === 'select') {
    return (
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn(
          base,
          'rounded-full px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-lavender-ink/50 disabled:opacity-50',
        )}
      >
        <option value="">Bitte wählen</option>
        {input.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <Input
      id={id}
      type={input.type === 'date' ? 'date' : 'text'}
      inputMode={input.type === 'number' ? 'decimal' : undefined}
      min={input.type === 'date' ? todayIso() : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={input.placeholder}
      disabled={disabled}
      autoComplete="off"
      maxLength={80}
      className={base}
    />
  );
}
