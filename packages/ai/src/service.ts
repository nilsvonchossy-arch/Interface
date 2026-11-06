// Chat-Dienst: hält Gespräche und Vorschläge, baut pro Frage die Werkzeuge und den Kontext und führt die Runde
// mit Claude (oder der gespielten KI) aus. Die Web-App ruft nur diese Funktionen auf.

import type { Lagebild } from '@cortex/lagebild';
import type { AgentAccess } from './agent-tools';
import type { Markets } from '@cortex/markets';
import type { CalendarEvent, Vault } from '@cortex/vault';
import { todayIn } from '@cortex/vault';
import { CHAT_MODEL, createClient, runChat, titleFor } from './chat';
import { MOCK_MODEL, runMockChat } from './mock';
import { createProposals, type Proposals } from './proposals';
import { contextMessage } from './prompt';
import type { ChatStore, ChatTurn, Conversation, ToolChip } from './store';
import { createTools, findInboxDir, inLocalRange } from './tools';
import type { ChatEvent, Proposal, UiState } from './types';
import type { Visual } from './visuals';

const SCREEN_LABELS: Record<string, string> = {
  '/': 'Heute',
  '/projekte': 'Projekte',
  '/kalender': 'Kalender',
  '/ziele': 'Ziele',
  '/todos': 'Todos',
  '/agenten': 'Agenten',
  '/uni': 'Uni',
  '/brain': 'Brain',
  '/maerkte': 'Märkte',
  '/lagebild': 'Lagebild',
  '/design': 'Design System',
};

export interface ChatServiceOptions {
  vault: Vault;
  store: ChatStore;
  timeZone: string;
  /** „mock“ spielt die KI ohne Claude (Tests). Sonst wird CORTEX_CLAUDE_KEY gebraucht. */
  mode?: 'claude' | 'mock';
  apiKey?: string | undefined;
  /** Inbox-Ordner; ohne Angabe wird er im Vault gesucht (00_inbox, „00 Inbox“, Inbox). */
  inboxDir?: string | undefined;
  repoStatus?: ((repo: string) => Promise<unknown>) | undefined;
  /** Marktdaten für market_* und Kurs-Charts */
  markets?: Markets | undefined;
  /** Lagebild-Folgen für Nachfragen */
  lagebild?: Lagebild | undefined;
  /** Agenten und Job-Board */
  agents?: AgentAccess | undefined;
  /** Agent starten nach Bestätigung (run_agent) */
  runAgent?: ((id: string) => Promise<string>) | undefined;
  now?: () => Date;
}

export interface ChatService {
  readonly mode: 'claude' | 'mock';
  /** Ist ein Schlüssel da (oder läuft die gespielte KI)? */
  ready(): boolean;
  conversation(id?: string): (Conversation & { proposalList: Proposal[] }) | null;
  list(): ReturnType<ChatStore['list']>;
  send(
    input: { conversationId?: string | undefined; text: string; ui: UiState },
    emit: (event: ChatEvent) => void,
    signal?: AbortSignal,
  ): Promise<void>;
  confirm(proposalId: string): Promise<Proposal>;
  reject(proposalId: string): Proposal;
}

function eventLine(e: CalendarEvent, timeZone: string): string {
  if (e.allDay) return e.title;
  const time = new Intl.DateTimeFormat('de-AT', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(e.start));
  return `${time} ${e.title}`;
}

const nextDay = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

export function createChatService(opts: ChatServiceOptions): ChatService {
  const { vault, store, timeZone } = opts;
  const mode = opts.mode ?? 'claude';
  const now = opts.now ?? (() => new Date());
  const proposals: Proposals = createProposals(store, () => now().getTime(), { runAgent: opts.runAgent });
  const key = () => opts.apiKey ?? process.env.CORTEX_CLAUDE_KEY;

  const screenLabel = (route: string) =>
    SCREEN_LABELS[route] ?? Object.entries(SCREEN_LABELS).find(([r]) => r !== '/' && route.startsWith(`${r}/`))?.[1];

  return {
    mode,
    ready: () => mode === 'mock' || Boolean(key()?.trim()),
    conversation(id) {
      const c = id ? store.get(id) : store.latest();
      return c ? { ...c, proposalList: store.proposals(c.id) } : null;
    },
    list: () => store.list(),

    async send(input, emit, signal) {
      const conv = (input.conversationId && store.get(input.conversationId)) || store.create();
      const at = now();
      const today = todayIn(timeZone, at);
      const chips = new Map<string, ToolChip>();
      const proposalIds: string[] = [];
      const visuals: Visual[] = [];
      const userTurn: ChatTurn = { role: 'user', text: input.text, at: at.toISOString() };

      // Jedes Ereignis geht an den Browser; Chips merken wir uns für den gespeicherten Verlauf.
      const track = (e: ChatEvent) => {
        if (e.type === 'tool') chips.set(e.id, { id: e.id, name: e.name, label: e.label, status: e.status, summary: e.summary });
        if (e.type === 'proposal') proposalIds.push(e.proposal.id);
        if (e.type === 'visual') visuals.push(e.visual);
        emit(e);
      };

      const client = mode === 'claude' ? createClient(key()) : null;
      track({ type: 'start', conversationId: conv.id, model: client ? CHAT_MODEL : MOCK_MODEL });

      const tools = createTools({
        vault,
        timeZone,
        today,
        conversationId: conv.id,
        inboxDir: opts.inboxDir ?? findInboxDir(vault.list().map((n) => n.folder)),
        repoStatus: opts.repoStatus,
        markets: opts.markets,
        lagebild: opts.lagebild,
        agents: opts.agents,
        propose: (title, detail, action) => proposals.add(conv.id, title, detail, action),
        emit: track,
      });

      try {
        let result;
        if (client) {
          const { events } = await vault.calendar({ from: today, to: nextDay(today) });
          const context = contextMessage({
            now: at,
            timeZone,
            today,
            ui: input.ui,
            screenLabel: screenLabel(input.ui.route),
            todayEvents: events
              .filter((e) => inLocalRange(e, today, nextDay(today), timeZone))
              .slice(0, 12)
              .map((e) => eventLine(e, timeZone)),
          });
          result = await runChat({
            client,
            history: conv.messages,
            userText: input.text,
            context,
            tools,
            emit: track,
            signal,
            // Gesprochene Fragen: weniger Überlegen, damit die erste Silbe schnell kommt
            effort: input.ui.voice ? 'low' : 'medium',
          });
        } else {
          result = await runMockChat({ history: conv.messages, userText: input.text, tools, emit: track, today, ui: input.ui });
        }
        conv.messages = result.messages;
        conv.turns.push(userTurn, {
          role: 'assistant',
          text: result.text,
          at: now().toISOString(),
          ...(chips.size ? { tools: [...chips.values()] } : {}),
          ...(proposalIds.length ? { proposals: proposalIds } : {}),
          ...(visuals.length ? { visuals } : {}),
        });
        const needsTitle = !conv.title;
        if (needsTitle) conv.title = input.text.slice(0, 40);
        store.save(conv);
        track({ type: 'done', stopReason: result.stopReason, usage: result.usage });
        // Schöner Titel mit Haiku danach, ohne die Antwort aufzuhalten. Schreibt nur den Titel.
        if (needsTitle && client) {
          void titleFor(client, input.text).then((title) => title && store.setTitle(conv.id, title));
        }
      } catch (err) {
        const message = signal?.aborted ? 'Abgebrochen' : errorText(err);
        // Verlauf für die API bleibt wie vorher, die Frage steht mit Fehler im Chat.
        conv.turns.push(userTurn, {
          role: 'assistant',
          text: '',
          at: now().toISOString(),
          error: message,
          ...(chips.size ? { tools: [...chips.values()] } : {}),
        });
        store.save(conv);
        track({ type: 'error', message });
      }
    },

    confirm: (id) => proposals.confirm(id, vault),
    reject: (id) => proposals.reject(id),
  };
}

/** Fehlermeldung für den Chat, ohne Schlüssel oder Interna. */
export function errorText(err: unknown): string {
  const e = err as { status?: number; message?: string; name?: string };
  if (e?.status === 401) return 'Der Claude-Schlüssel wird nicht angenommen. Bitte in .env prüfen.';
  if (e?.status === 429) return 'Zu viele Anfragen oder Ausgabelimit erreicht. Kurz warten.';
  if (e?.status === 529 || e?.status === 503) return 'Claude ist gerade überlastet. Gleich noch einmal versuchen.';
  if (typeof e?.status === 'number' && e.status >= 400 && e.status < 500) return `Anfrage abgelehnt (${e.status}).`;
  if (typeof e?.status === 'number') return `Claude antwortet nicht (${e.status}).`;
  if (e?.name === 'MissingKeyError' || /CORTEX_CLAUDE_KEY/.test(e?.message ?? '')) return e.message ?? 'Kein Schlüssel';
  return e?.message ? `Fehler: ${e.message.slice(0, 200)}` : 'Unbekannter Fehler';
}
