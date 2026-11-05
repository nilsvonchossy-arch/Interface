import type { CalendarEvent, CalendarSourceInfo } from '@cortex/vault';
import type { Metadata } from 'next';
import { VaultProblem } from '@/components/vault-problem';
import { addDays, monthGrid, weekStart } from '@/lib/calendar';
import { todayIn } from '@/lib/today';
import { getVault, TIME_ZONE, vaultConfig } from '@/lib/vault';
import { CalendarView, type CalendarMode } from './calendar-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Kalender' };

export default async function KalenderPage({ searchParams }: PageProps<'/kalender'>) {
  const cfg = vaultConfig();
  const params = await searchParams;
  const today = todayIn(TIME_ZONE);
  const date = typeof params.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.datum) ? params.datum : today;
  const mode: CalendarMode = params.ansicht === 'monat' ? 'monat' : 'woche';
  const range = mode === 'monat' ? monthGrid(date) : { from: weekStart(date), to: addDays(weekStart(date), 7) };

  let data: { events: CalendarEvent[]; sources: CalendarSourceInfo[] };
  try {
    data = await (await getVault()).calendar({ from: range.from, to: range.to });
  } catch (error) {
    return <VaultProblem title="Kalender" error={error} vaultPath={cfg.vaultPath} />;
  }
  return (
    <CalendarView
      initial={{ ...data, from: range.from, to: range.to }}
      initialDate={date}
      initialMode={mode}
      today={today}
      timeZone={TIME_ZONE}
      isDemo={cfg.isDemo}
    />
  );
}
