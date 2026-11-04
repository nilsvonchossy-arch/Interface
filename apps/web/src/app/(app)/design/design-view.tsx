'use client';

import { motion } from 'motion/react';
import { useTheme } from 'next-themes';
import { Bell, Check, FileText, Plus, RotateCcw, Search, Sparkles, SwatchBook, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Chip, ChipButton } from '@/components/ui/chip';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Progress } from '@/components/ui/progress';
import { Stat } from '@/components/ui/stat';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { itemEnter, pageEnter, spring } from '@/design/motion';
import { useMounted } from '@/lib/platform';
import { ACCENT_LABEL, ACCENTS, type Accent } from '@/lib/prefs';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

const ACCENT_NOTE: Record<Accent, string> = {
  indigo: 'Ruhig und technisch, nah an Linear.',
  koralle: 'Warm und persönlich, passt zum Lagebild.',
  mint: 'Frisch und hell, wirkt wie ein Werkzeug.',
};

const COLOR_GROUPS: { title: string; tokens: [string, string][] }[] = [
  {
    title: 'Flächen',
    tokens: [
      ['bg', 'Hintergrund'],
      ['bg-sidebar', 'Sidebar, Dock'],
      ['surface', 'Karten'],
      ['surface-2', 'Hover, Auswahl'],
      ['elevated', 'Dialoge, Palette'],
    ],
  },
  {
    title: 'Text und Linien',
    tokens: [
      ['fg', 'Text'],
      ['fg-2', 'Sekundär'],
      ['fg-3', 'Tertiär, Meta'],
      ['line', 'Linie'],
      ['line-strong', 'Linie betont'],
    ],
  },
  {
    title: 'Akzent und Zustände',
    tokens: [
      ['primary', 'Hauptaktion'],
      ['accent-fg', 'Akzent als Text'],
      ['success', 'Erledigt, live'],
      ['warning', 'Aufräumen'],
      ['danger', 'Überfällig'],
      ['info', 'Hinweis'],
    ],
  },
  {
    title: 'Notiz-Typen',
    tokens: [
      ['type-project', 'project'],
      ['type-goal', 'goal'],
      ['type-course', 'course'],
      ['type-daily', 'daily'],
      ['type-agent', 'agent-report'],
      ['type-job', 'job'],
      ['type-note', 'note'],
    ],
  },
];

const TYPE_SCALE: [string, string, string][] = [
  ['text-3xl font-semibold tracking-tight', '30 / Semibold', 'Begrüßung'],
  ['text-2xl font-semibold tracking-tight', '24 / Semibold', 'Notiz-Titel, Kennzahl'],
  ['text-lg font-semibold tracking-tight', '18 / Semibold', 'Karten-Überschrift groß'],
  ['text-sm', '14 / Regular', 'Fließtext'],
  ['text-ui font-medium', '13 / Medium', 'Bedienelemente, Listen'],
  ['text-xs text-fg-2', '12 / Regular', 'Meta, Zeiten'],
  ['text-2xs font-medium text-fg-3', '11 / Medium', 'Labels'],
];

const SPRINGS = Object.keys(spring) as (keyof typeof spring)[];

export function DesignView() {
  const accent = useUi((s) => s.accent);
  const setAccent = useUi((s) => s.setAccent);
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const { theme, setTheme } = useTheme();
  const mounted = useMounted(); // Theme kennt erst der Browser
  const [moved, setMoved] = useState(false);
  const [pressed, setPressed] = useState('alle');

  return (
    <>
      <PageHeader title="Styleguide" icon={<SwatchBook />}>
        <div className="flex items-center gap-1" role="group" aria-label="Darstellung">
          {(['dark', 'light', 'system'] as const).map((t) => (
            <ChipButton key={t} aria-pressed={mounted && theme === t} onClick={() => setTheme(t)}>
              {t === 'dark' ? 'Dunkel' : t === 'light' ? 'Hell' : 'System'}
            </ChipButton>
          ))}
        </div>
      </PageHeader>
      <div className="@container flex-1 overflow-y-auto">
        <motion.div variants={pageEnter} className="mx-auto w-full max-w-5xl space-y-12 px-4 py-8 md:px-8">
          <motion.section variants={itemEnter} className="max-w-2xl space-y-2">
            <p className="text-xs text-fg-3">Cortex Design System · Phase 1</p>
            <h2 className="text-3xl font-semibold tracking-tight">Ruhig, schnell, dicht an Information.</h2>
            <p className="text-sm leading-relaxed text-fg-2">
              Dark-first, eine Akzentfarbe, feine 1-px-Linien statt Schatten, Glas nur im KI-Dock. Alle Screens nutzen nur die
              Bausteine auf dieser Seite. Tokens stehen in <code className="font-mono text-xs">globals.css</code>, Federn in{' '}
              <code className="font-mono text-xs">design/motion.ts</code>.
            </p>
          </motion.section>

          <Section title="Akzentfarbe" note="Eine davon wird es. Die Wahl gilt sofort für die ganze App und bleibt gespeichert.">
            <div className="grid gap-3 @2xl:grid-cols-3">
              {ACCENTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAccent(a)}
                  aria-pressed={accent === a}
                  data-accent={a}
                  className={cn(
                    'group flex flex-col gap-3 rounded-xl border bg-surface p-4 text-left transition-colors hover:border-line-strong',
                    accent === a && 'border-primary/60',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="size-6 rounded-md bg-primary" />
                    <span className="text-sm font-medium">{ACCENT_LABEL[a]}</span>
                    {accent === a && <Check className="ml-auto size-4 text-accent-fg" />}
                  </div>
                  <p className="text-xs text-fg-2">{ACCENT_NOTE[a]}</p>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-fg">Speichern</span>
                    <span className="rounded-md bg-accent-soft px-2 py-1 text-xs text-accent-fg">Chip</span>
                    <span className="text-xs text-accent-fg underline underline-offset-4">Link</span>
                  </div>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Farben" note="Kontrast für Text mindestens 4,5:1 auf Hintergrund und Karte, hell wie dunkel.">
            <div className="space-y-6">
              {COLOR_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 text-2xs font-medium text-fg-3">{group.title}</p>
                  <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4 @3xl:grid-cols-7">
                    {group.tokens.map(([token, use]) => (
                      <div key={token} className="overflow-hidden rounded-lg border bg-surface">
                        <div className="h-12 border-b" style={{ background: `var(--${token})` }} />
                        <div className="px-2.5 py-2">
                          <p className="font-mono text-[11px]">{token}</p>
                          <p className="text-2xs text-fg-3">{use}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Typografie" note="Geist, eine Schrift für alles. Zahlen in Tabellen mit gleicher Breite (tabular).">
            <div className="divide-y rounded-xl border bg-surface">
              {TYPE_SCALE.map(([cls, size, use]) => (
                <div key={size} className="flex items-baseline gap-4 px-4 py-3">
                  <span className="w-28 shrink-0 text-2xs text-fg-3">{size}</span>
                  <span className={cn('min-w-0 flex-1 truncate', cls)}>Guten Morgen, das ist Cortex</span>
                  <span className="hidden text-xs text-fg-3 @xl:inline">{use}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Abstände und Radien" note="Raster von 4 px. Radien klein für Bedienelemente, größer für Flächen.">
            <div className="grid gap-4 @3xl:grid-cols-2">
              <div className="space-y-2 rounded-xl border bg-surface p-4">
                {[4, 8, 12, 16, 24, 32, 48].map((px) => (
                  <div key={px} className="flex items-center gap-3">
                    <span className="tabular w-10 text-right text-2xs text-fg-3">{px}</span>
                    <span className="h-2 rounded-sm bg-primary/70" style={{ width: px * 3 }} />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-surface p-4">
                {[
                  ['sm', 'rounded-sm', '6'],
                  ['md', 'rounded-md', '8'],
                  ['lg', 'rounded-lg', '10'],
                  ['xl', 'rounded-xl', '14'],
                  ['full', 'rounded-full', '∞'],
                ].map(([name, cls, px]) => (
                  <div key={name} className="flex flex-col items-center gap-1.5">
                    <span className={cn('size-14 border border-line-strong bg-surface-2', cls)} />
                    <span className="text-2xs text-fg-3">
                      {name} · {px}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Section>

          <Section
            title="Bewegung"
            note="Federn statt fester Zeiten. Mit „Bewegung reduzieren“ im System springt alles direkt ans Ziel."
          >
            <div className="space-y-3 rounded-xl border bg-surface p-4">
              {SPRINGS.map((name) => (
                <div key={name} className="flex items-center gap-3">
                  <span className="w-16 text-2xs text-fg-3">{name}</span>
                  <div className="relative h-8 flex-1 rounded-md bg-surface-2/60">
                    <motion.span
                      className="absolute top-1 left-1 size-6 rounded-md bg-primary"
                      animate={{ left: moved ? 'calc(100% - 1.75rem)' : '0.25rem' }}
                      transition={spring[name]}
                    />
                  </div>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setMoved((m) => !m)}>
                <RotateCcw /> Abspielen
              </Button>
            </div>
          </Section>

          <Section title="Komponenten">
            <div className="grid gap-4 @3xl:grid-cols-2">
              <Demo title="Button">
                <div className="flex flex-wrap items-center gap-2">
                  <Button>
                    <Plus /> Neue Notiz
                  </Button>
                  <Button variant="secondary">Sekundär</Button>
                  <Button variant="outline">Umriss</Button>
                  <Button variant="ghost">Dezent</Button>
                  <Button variant="destructive">
                    <Trash2 /> Löschen
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="lg">Groß</Button>
                  <Button size="sm">Klein</Button>
                  <Button size="xs">Mini</Button>
                  <Button size="icon" variant="secondary" aria-label="Benachrichtigungen">
                    <Bell />
                  </Button>
                  <Button disabled>Gesperrt</Button>
                </div>
              </Demo>

              <Demo title="Chip">
                <div className="flex flex-wrap gap-1.5">
                  <Chip>neutral</Chip>
                  <Chip tone="accent">Phase 4</Chip>
                  <Chip tone="success">aktiv</Chip>
                  <Chip tone="warning">Aufräumen</Chip>
                  <Chip tone="danger">überfällig</Chip>
                  <Chip tone="info">Hinweis</Chip>
                  <Chip dot="var(--type-project)">Projekt</Chip>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Beispielfilter">
                  {['alle', 'offen', 'erledigt'].map((v) => (
                    <ChipButton
                      key={v}
                      aria-pressed={pressed === v}
                      onClick={() => setPressed(v)}
                      count={v === 'alle' ? 19 : undefined}
                    >
                      {v}
                    </ChipButton>
                  ))}
                </div>
              </Demo>

              <Demo title="Eingabe und Tastenkürzel">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-3"
                    aria-hidden
                  />
                  <Input placeholder="Im Vault suchen …" aria-label="Beispielsuche" className="h-8 pl-8 text-ui" />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-fg-2">
                  <span className="flex items-center gap-1.5">
                    <Kbd keys={['mod', 'K']} /> Befehle
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Kbd keys={['mod', 'J']} /> KI-Dock
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Kbd keys={['G', 'H']} /> Heute
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Kbd keys={['[']} /> Sidebar
                  </span>
                </div>
              </Demo>

              <Demo title="Tabs">
                <Tabs defaultValue="board">
                  <TabsList>
                    <TabsTrigger value="board">Board</TabsTrigger>
                    <TabsTrigger value="liste">Liste</TabsTrigger>
                    <TabsTrigger value="zeit">Zeitachse</TabsTrigger>
                  </TabsList>
                  <TabsContent value="board" className="pt-2 text-xs text-fg-2">
                    Projekte als Spalten nach Status.
                  </TabsContent>
                  <TabsContent value="liste" className="pt-2 text-xs text-fg-2">
                    Alle Projekte als dichte Liste.
                  </TabsContent>
                  <TabsContent value="zeit" className="pt-2 text-xs text-fg-2">
                    Fälligkeiten auf einer Zeitachse.
                  </TabsContent>
                </Tabs>
              </Demo>

              <Demo title="Kennzahl und Fortschritt">
                <div className="grid grid-cols-2 gap-2">
                  <Stat label="Offene Aufgaben" value="19" hint="3 heute fällig" />
                  <Stat label="Quartalsziele" value="28 %" hint="+5 Punkte" trend="up" />
                </div>
                <Progress value={62} aria-label="Beispiel-Fortschritt 62 Prozent" className="h-1.5" />
              </Demo>

              <Demo title="Dialog, Tooltip, Befehlspalette">
                <div className="flex flex-wrap items-center gap-2">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="secondary">Dialog öffnen</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Notiz ändern?</DialogTitle>
                        <DialogDescription>
                          Die KI möchte in „Cortex“ den nächsten Schritt setzen. Jede Änderung wird ein eigener Commit.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <DialogClose asChild>
                          <Button variant="ghost">Abbrechen</Button>
                        </DialogClose>
                        <DialogClose asChild>
                          <Button>Bestätigen</Button>
                        </DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline">Tooltip</Button>
                    </TooltipTrigger>
                    <TooltipContent>Kurzer Hinweis</TooltipContent>
                  </Tooltip>
                  <Button variant="ghost" onClick={() => setPaletteOpen(true)}>
                    <Sparkles /> Palette <Kbd keys={['mod', 'K']} />
                  </Button>
                </div>
              </Demo>

              <Demo title="Tabelle" className="@3xl:col-span-2">
                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Stelle</TableHead>
                        <TableHead>Firma</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        ['Werkstudent Data Analytics', 'Beispiel AG', 'neu', 8],
                        ['Praktikum Strategie', 'Muster GmbH', 'beworben', 7],
                        ['Junior Controlling', 'Platzhalter KG', 'neu', 6],
                      ].map(([role, company, status, score]) => (
                        <TableRow key={String(role)}>
                          <TableCell className="font-medium">{role}</TableCell>
                          <TableCell className="text-fg-2">{company}</TableCell>
                          <TableCell>
                            <Chip tone={status === 'beworben' ? 'accent' : 'neutral'}>{status}</Chip>
                          </TableCell>
                          <TableCell className="tabular text-right">{score}/10</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Demo>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <FileText /> Karte
                  </CardTitle>
                  <CardAction>
                    <Chip tone="success">aktiv</Chip>
                  </CardAction>
                </CardHeader>
                <CardContent className="text-ui text-fg-2">Fläche mit 1-px-Linie, Titel als Label, Aktionen rechts.</CardContent>
                <CardFooter>Fußzeile für Quelle oder Stand</CardFooter>
              </Card>

              <Card>
                <EmptyState icon={<Sparkles />} title="Leerer Zustand">
                  Erklärt, was hier erscheinen wird und wie man es füllt.
                </EmptyState>
              </Card>
            </div>
          </Section>
        </motion.div>
      </div>
    </>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <motion.section variants={itemEnter} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {note && <p className="mt-0.5 text-xs text-fg-3">{note}</p>}
      </div>
      {children}
    </motion.section>
  );
}

function Demo({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-3 rounded-xl border bg-surface p-4', className)}>
      <p className="text-2xs font-medium text-fg-3">{title}</p>
      {children}
    </div>
  );
}
