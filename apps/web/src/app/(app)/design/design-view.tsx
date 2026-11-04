'use client';

import { useTheme } from 'next-themes';
import { ArrowUpRight, Bell, CalendarClock, Plus, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { PageHeader, PageScroll } from '@/components/shell/page-header';
import { Bars } from '@/components/ui/bars';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Chip } from '@/components/ui/chip';
import { CountUp } from '@/components/ui/count-up';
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
import { Donut } from '@/components/ui/donut';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { PillTabs } from '@/components/ui/pill-tabs';
import { Progress } from '@/components/ui/progress';
import { Stat } from '@/components/ui/stat';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tip } from '@/components/ui/tip';
import { WeekStrip } from '@/components/ui/week-strip';
import { useMounted } from '@/lib/platform';
import { useIndicator } from '@/lib/use-indicator';
import { useUi } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

const COLOR_GROUPS: { title: string; tokens: [string, string][] }[] = [
  {
    title: 'Flächen und Ink',
    tokens: [
      ['bg', 'Hintergrund'],
      ['surface', 'Karte'],
      ['surface-2', 'Innenfläche'],
      ['ink', 'Sidebar, Primär'],
      ['line', 'Linie, Spur'],
    ],
  },
  {
    title: 'Text',
    tokens: [
      ['fg', 'Text'],
      ['fg-2', 'Sekundär'],
      ['fg-3', 'Meta (Vorlage dunkler)'],
      ['accent-fg', 'Akzent als Text'],
    ],
  },
  {
    title: 'Akzente und Kacheln',
    tokens: [
      ['lavender', 'Haupt-Akzent'],
      ['lavender-soft', 'Aktiver Kreis'],
      ['lavender-ink', 'Icons auf Lavendel'],
      ['pink', 'Zweit-Akzent'],
      ['mint', 'Kachel'],
      ['sky', 'Kachel'],
      ['success', 'Verfügbar, aktiv'],
    ],
  },
];

const TYPE_SCALE: [string, string, string][] = [
  ['text-metric font-semibold', '46 / 600 / −0,03em', 'Kennzahl'],
  ['text-title font-semibold', '40 / 600 / −0,025em', 'Seitentitel'],
  ['text-lg font-semibold', '18 / 600', 'Kartentitel'],
  ['text-sm', '14 / 400', 'Fließtext'],
  ['text-ui font-medium', '13 / 500', 'Listen, Bedienelemente'],
  ['text-xs text-fg-3', '12 / 400', 'Meta'],
  ['text-2xs font-medium', '11 / 500', 'Badges'],
];

const MOTION_VALUES: [string, string][] = [
  ['Standard-Kurve', 'cubic-bezier(0.22, 1, 0.36, 1)'],
  ['Expo-Kurve', 'cubic-bezier(0.16, 1, 0.3, 1)'],
  ['Abgang', '80 ms, nur Deckkraft'],
  ['Element-Enter', '550 ms, y 12 px, Blur 10 px (Karte 6 px)'],
  ['Versatz Elemente / Wörter / Balken', '60 / 70 / 50 ms'],
  ['Karteninhalt', '120 ms nach der Fläche'],
  ['Count-up / Balken', '1100 / 700 ms'],
  ['Indikator', '420 ms Expo-Kurve (CSS-Ersatz der Feder 420/38/0,9)'],
  ['Tooltip', '140 ms'],
];

export function DesignView() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted(); // Theme kennt erst der Browser
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const [replay, setReplay] = useState(0);
  const [pill, setPill] = useState('alle');
  const [indicator, setIndicator] = useState(0);
  const demo = useRef<HTMLDivElement>(null);
  const demoBox = useIndicator(demo, '[aria-pressed="true"]', String(indicator));

  return (
    <PageScroll className="space-y-5">
      <PageHeader
        title="Styleguide"
        subtitle="Bausteine, Farben und Bewegung von Cortex. Look nach der Design-Vorlage „Dashboard V18“."
      >
        <PillTabs
          label="Darstellung"
          value={mounted ? (theme ?? 'light') : 'light'}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' },
            { value: 'system', label: 'System' },
          ]}
        />
      </PageHeader>

      <Card index={0}>
        <CardHeader>
          <CardTitle>Farben</CardTitle>
          <CardAction>
            <span className="text-xs text-fg-3">Text mindestens 4,5:1</span>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-5 pb-6">
          {COLOR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2 text-xs font-medium text-fg-3">{group.title}</p>
              <div className="grid grid-cols-2 gap-3 @xl:grid-cols-4 @4xl:grid-cols-7">
                {group.tokens.map(([token, use]) => (
                  <div key={token} className="overflow-hidden rounded-tile bg-surface-2">
                    <div className="h-14" style={{ background: `var(--${token})` }} />
                    <div className="px-3 py-2">
                      <p className="text-xs font-medium">{token}</p>
                      <p className="text-2xs text-fg-3">{use}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="bg-banner flex h-16 items-center rounded-tile px-5 text-sm font-medium text-banner-fg">
            Banner-Verlauf
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 @4xl:grid-cols-2">
        <Card index={1}>
          <CardHeader>
            <CardTitle>Typografie</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-6">
            {TYPE_SCALE.map(([cls, size, use]) => (
              <div key={size} className="flex items-baseline gap-4">
                <span className="w-32 shrink-0 text-2xs text-fg-3">{size}</span>
                <span className={cn('min-w-0 flex-1 truncate', cls)}>{use === 'Kennzahl' ? '10,3' : use}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card index={2}>
          <CardHeader>
            <CardTitle>Bewegung</CardTitle>
            <CardAction>
              <Button variant="secondary" size="sm" onClick={() => setReplay((r) => r + 1)}>
                <RotateCcw /> Einblenden zeigen
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-4 pb-6">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
              {MOTION_VALUES.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-fg-3">{k}</dt>
                  <dd className="tabular">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="flex items-center gap-4 rounded-tile bg-surface-2 p-3">
              <div ref={demo} className="relative flex flex-col gap-1 rounded-full bg-ink p-1.5">
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-0 left-0 size-9 rounded-full bg-lavender-soft',
                    demoBox.animate && 'indicator-move',
                  )}
                  style={{ translate: `${demoBox.x}px ${demoBox.y}px`, opacity: demoBox.ready ? 1 : 0 }}
                />
                {[0, 1, 2, 3].map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIndicator(i)}
                    aria-pressed={indicator === i}
                    aria-label={`Indikator auf Position ${i + 1}`}
                    className="relative flex size-9 items-center justify-center rounded-full"
                  >
                    <span className={cn('relative size-1.5 rounded-full', indicator === i ? 'bg-ink' : 'bg-white/55')} />
                  </button>
                ))}
              </div>
              <p className="text-xs text-fg-3">
                Klick auf einen Punkt: Der Kreis gleitet wie in der Sidebar (420 ms, Expo-Kurve, kein Überschwingen).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* key: Ein Klick auf „Einblenden zeigen“ baut diese Karten neu auf und spielt die Choreografie ab */}
      <div key={replay} className="grid gap-5 @2xl:grid-cols-3">
        <Stat
          index={3}
          icon={<Bell />}
          label="Kennzahl mit Count-up"
          value={<CountUp value={10.3} decimals={1} suffix=" h" />}
          hint="+50 % zur Vorwoche"
          trend="up"
        />
        <Stat index={4} icon={<Sparkles />} label="Balken" value={<CountUp value={35.9} decimals={1} suffix=" h" />}>
          <Bars
            label="Fokuszeit je Tag"
            height={72}
            items={[
              { label: 'Mo', value: 55 },
              { label: 'Di', value: 70 },
              { label: 'Mi', value: 90, highlight: true, display: '8,1 h' },
              { label: 'Do', value: 62 },
              { label: 'Fr', value: 40 },
            ]}
          />
        </Stat>
        <Card index={5}>
          <CardHeader>
            <CardTitle>Ring und Fortschritt</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-6">
            <div className="flex items-center gap-4">
              <Donut value={68} size={72} stroke={7} label="68 Prozent belegt">
                <CountUp value={68} className="text-sm font-semibold" />
              </Donut>
              <p className="text-xs text-fg-3">Ring zeichnet sich ein, Zahl zählt mit.</p>
            </div>
            <Progress value={62} aria-label="Beispiel-Fortschritt 62 Prozent" />
            <Progress value={38} tone="ink" aria-label="Beispiel-Fortschritt 38 Prozent" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 @4xl:grid-cols-2">
        <Card index={6}>
          <CardHeader>
            <CardTitle>Knöpfe, Chips, Badges</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pb-6">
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
              <Button size="icon" variant="outline" aria-label="Benachrichtigungen">
                <Bell />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip>neutral</Chip>
              <Chip tone="accent">Phase 4</Chip>
              <Chip tone="success" dot="var(--success)">
                verfügbar
              </Chip>
              <Chip tone="warning">Aufräumen</Chip>
              <Chip tone="danger">überfällig</Chip>
              <Chip tone="info">Hinweis</Chip>
              <Badge>Video</Badge>
              <Badge>Doc</Badge>
            </div>
            <PillTabs
              label="Beispielfilter"
              value={pill}
              onChange={setPill}
              options={[
                { value: 'alle', label: 'Alle', count: 19 },
                { value: 'offen', label: 'Offen' },
                { value: 'erledigt', label: 'Erledigt' },
              ]}
            />
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input placeholder="Im Vault suchen …" aria-label="Beispielsuche" className="pl-10 text-ui" />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-fg-2">
              <span className="flex items-center gap-1.5">
                <Kbd keys={['mod', 'K']} /> Befehle
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd keys={['mod', 'J']} /> KI-Dock
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd keys={['G', 'H']} /> Heute
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card tone="ink" index={6} className="p-3">
            <p className="reveal-in-card px-3 pt-2 pb-3 text-ui text-white/70" style={{ '--j': 0 } as React.CSSProperties}>
              Dunkle Akzentkarte · Nächster Termin in 25 Min.
            </p>
            <div
              className="reveal-in-card flex items-center gap-3 rounded-full bg-white p-2 text-[#17131a]"
              style={{ '--j': 1 } as React.CSSProperties}
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-[#cdc6ec]" aria-hidden>
                <CalendarClock className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">Lernrunde Statistik</p>
                <p className="text-xs text-[#6b6471]">14:00–15:30 · Bibliothek</p>
              </div>
              <span className="flex size-10 items-center justify-center rounded-full ring-1 ring-[#ddd5e0]" aria-hidden>
                <ArrowUpRight className="size-4" />
              </span>
            </div>
          </Card>
          <Card index={6}>
            <CardHeader>
              <CardTitle>Wochenleiste und Tabs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pb-6">
              <WeekStrip
                days={[
                  { label: 'Mo', date: 2, busy: true },
                  { label: 'Di', date: 3, busy: true },
                  { label: 'Mi', date: 4, today: true },
                  { label: 'Do', date: 5, busy: true },
                  { label: 'Fr', date: 6, busy: true },
                  { label: 'Sa', date: 7 },
                  { label: 'So', date: 8 },
                ]}
              />
              <Tabs defaultValue="board">
                <TabsList>
                  <TabsTrigger value="board">Board</TabsTrigger>
                  <TabsTrigger value="liste">Liste</TabsTrigger>
                  <TabsTrigger value="zeit">Zeitachse</TabsTrigger>
                </TabsList>
                <TabsContent value="board" className="pt-2 text-xs text-fg-3">
                  Projekte als Spalten nach Status.
                </TabsContent>
                <TabsContent value="liste" className="pt-2 text-xs text-fg-3">
                  Alle Projekte als dichte Liste.
                </TabsContent>
                <TabsContent value="zeit" className="pt-2 text-xs text-fg-3">
                  Fälligkeiten auf einer Zeitachse.
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card index={6}>
          <CardHeader>
            <CardTitle>Tabelle</CardTitle>
          </CardHeader>
          <CardContent className="pb-6">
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
          </CardContent>
        </Card>
        <Card index={6}>
          <CardHeader>
            <CardTitle>Dialog und Palette</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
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
            <Tip label="Kurzer Hinweis">
              <Button variant="outline">Tooltip</Button>
            </Tip>
            <Button variant="ghost" onClick={() => setPaletteOpen(true)}>
              <Sparkles /> Palette <Kbd keys={['mod', 'K']} />
            </Button>
          </CardContent>
          <CardFooter>
            <EmptyState title="Leerer Zustand" className="w-full py-4">
              Erklärt, was hier erscheinen wird und wie man es füllt.
            </EmptyState>
          </CardFooter>
        </Card>
      </div>
    </PageScroll>
  );
}
