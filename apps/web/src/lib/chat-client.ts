'use client';

// Chat im Browser: ein Zustand für Dock und Handy-Blatt, Streaming über fetch (POST mit SSE-Antwort).
// Typen kommen aus @cortex/ai, der Code dort läuft nur auf dem Server.

import type { ChatEvent, ChatTurn, Proposal, UiAction, UiState as ChatUiState } from '@cortex/ai';
import { createStore, useStore } from 'zustand';
import { showOnStage } from './stage-store';

export interface ConversationInfo {
  id: string;
  title: string | null;
  updatedAt: string;
  turns: number;
}

interface ChatState {
  loaded: boolean;
  /** Schlüssel vorhanden (oder Test-KI)? null = noch unbekannt */
  ready: boolean | null;
  mode: 'claude' | 'mock' | null;
  conversationId: string | null;
  turns: ChatTurn[];
  proposals: Record<string, Proposal>;
  conversations: ConversationInfo[];
  streaming: boolean;
  /** Fehler außerhalb einer Antwort, z. B. „kein Schlüssel“ */
  notice: string | null;
  /** Frage von außen (z. B. „Nachfragen“ im Lagebild): Text fürs Eingabefeld und Kontext für die KI */
  request: { n: number; text: string; label: string; context: Partial<ChatUiState> } | null;
}

const initial: ChatState = {
  loaded: false,
  ready: null,
  mode: null,
  conversationId: null,
  turns: [],
  proposals: {},
  conversations: [],
  streaming: false,
  notice: null,
  request: null,
};

export const chatStore = createStore<ChatState>()(() => initial);
let controller: AbortController | null = null;
/** Zählt neue Gespräche: Eine ältere Ladeantwort darf ein neues, leeres Gespräch nicht überschreiben. */
let generation = 0;

export function useChat<T>(selector: (s: ChatState) => T): T {
  return useStore(chatStore, selector);
}

const set = chatStore.setState;
const get = chatStore.getState;

interface LoadResponse {
  ready: boolean;
  mode: 'claude' | 'mock';
  conversation: { id: string; title: string | null; turns: ChatTurn[]; proposals: Proposal[] } | null;
  conversations: ConversationInfo[];
}

/** Lädt das letzte (oder ein bestimmtes) Gespräch. */
export async function loadChat(id?: string): Promise<void> {
  const gen = generation;
  try {
    const res = await fetch(`/api/chat${id ? `?id=${encodeURIComponent(id)}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
    const data = (await res.json()) as LoadResponse;
    if (get().streaming || gen !== generation) {
      set({ loaded: true, ready: data.ready, mode: data.mode, conversations: data.conversations });
      return;
    }
    set({
      loaded: true,
      ready: data.ready,
      mode: data.mode,
      conversations: data.conversations,
      conversationId: data.conversation?.id ?? null,
      turns: data.conversation?.turns ?? [],
      proposals: Object.fromEntries((data.conversation?.proposals ?? []).map((p) => [p.id, p])),
      notice: null,
    });
  } catch (err) {
    set({ loaded: true, notice: `Chat nicht erreichbar: ${err instanceof Error ? err.message : String(err)}` });
  }
}

/** Frage ins Eingabefeld des Docks legen, mit Kontext für die KI (z. B. welche Lagebild-Meldung). */
export function askAbout(text: string, label: string, context: Partial<ChatUiState>): void {
  set({ request: { n: (get().request?.n ?? 0) + 1, text, label, context } });
}

export function newConversation(): void {
  generation++;
  if (get().streaming) stopChat();
  set({ conversationId: null, turns: [], proposals: {}, notice: null });
}

export function stopChat(): void {
  controller?.abort();
}

/** Letzte (laufende) Antwort im Verlauf ändern. */
function patchLive(patch: (turn: ChatTurn) => ChatTurn): void {
  const turns = get().turns;
  const last = turns.at(-1);
  if (!last || last.role !== 'assistant') return;
  set({ turns: [...turns.slice(0, -1), patch(last)] });
}

function apply(event: ChatEvent, onUi: (action: UiAction) => void): void {
  switch (event.type) {
    case 'start':
      set({ conversationId: event.conversationId });
      break;
    case 'text':
      patchLive((t) => ({ ...t, text: t.text + event.delta }));
      break;
    case 'tool':
      patchLive((t) => {
        const tools = [...(t.tools ?? [])];
        const i = tools.findIndex((c) => c.id === event.id);
        const chip = { id: event.id, name: event.name, label: event.label, status: event.status, summary: event.summary };
        if (i >= 0) tools[i] = chip;
        else tools.push(chip);
        return { ...t, tools };
      });
      break;
    case 'proposal':
      set({ proposals: { ...get().proposals, [event.proposal.id]: event.proposal } });
      patchLive((t) => ({ ...t, proposals: [...(t.proposals ?? []), event.proposal.id] }));
      break;
    case 'ui':
      onUi(event.action);
      break;
    case 'visual':
      showOnStage(event.visual);
      patchLive((t) => ({ ...t, visuals: [...(t.visuals ?? []), event.visual] }));
      break;
    case 'error':
      patchLive((t) => ({ ...t, error: event.message }));
      break;
    case 'done':
      break;
  }
}

/** Liest Server-Sent Events aus einem fetch-Body. */
async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (e: ChatEvent) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const data = chunk
        .split('\n')
        .filter((l) => l.startsWith('data: '))
        .map((l) => l.slice(6))
        .join('\n');
      if (data) onEvent(JSON.parse(data) as ChatEvent);
    }
  }
}

/**
 * Frage senden. observe bekommt zusätzlich jedes Ereignis dieser Antwort (Stimme liest mit).
 * Ergebnis: false, wenn nichts gesendet wurde (leer, schon eine Antwort unterwegs, Fehler vor dem Strom).
 */
export async function sendChat(
  text: string,
  ui: ChatUiState,
  onUi: (action: UiAction) => void,
  observe?: (event: ChatEvent) => void,
): Promise<boolean> {
  const question = text.trim();
  if (!question || get().streaming) return false;
  const at = new Date().toISOString();
  set({
    streaming: true,
    notice: null,
    turns: [...get().turns, { role: 'user', text: question, at }, { role: 'assistant', text: '', at }],
  });
  controller = new AbortController();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ conversationId: get().conversationId ?? undefined, text: question, ui }),
      signal: controller.signal,
    });
    if (!res.ok || !res.body) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      // Frage und leere Antwort wieder entfernen; der Hinweis steht über dem Eingabefeld.
      set({
        turns: get().turns.slice(0, -2),
        notice: data.error ?? `Fehler ${res.status}`,
        ...(data.code === 'no_key' ? { ready: false } : {}),
      });
      return false;
    }
    await readEvents(res.body, (e) => {
      apply(e, onUi);
      observe?.(e);
    });
    return true;
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    patchLive((t) => ({ ...t, error: aborted ? 'Abgebrochen' : 'Verbindung unterbrochen' }));
    return true;
  } finally {
    controller = null;
    set({ streaming: false });
    // Titel und Liste der Gespräche nachladen (ohne den laufenden Verlauf zu ersetzen)
    void fetch(`/api/chat?id=${encodeURIComponent(get().conversationId ?? '')}`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<LoadResponse>) : null))
      .then((data) => data && set({ conversations: data.conversations }))
      .catch(() => undefined);
  }
}

/** Vorschlag bestätigen oder ablehnen (Klick auf den Chip). */
export async function decideProposal(id: string, action: 'confirm' | 'reject'): Promise<void> {
  const before = get().proposals[id];
  if (!before || before.status !== 'pending') return;
  set({ proposals: { ...get().proposals, [id]: { ...before, result: 'läuft' } } });
  try {
    const res = await fetch(`/api/chat/proposals/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as { proposal?: Proposal; error?: string };
    const next: Proposal = data.proposal ?? { ...before, status: 'failed', result: data.error ?? `Fehler ${res.status}` };
    set({ proposals: { ...get().proposals, [id]: next } });
  } catch {
    set({ proposals: { ...get().proposals, [id]: { ...before, status: 'failed', result: 'Keine Verbindung' } } });
  }
}
