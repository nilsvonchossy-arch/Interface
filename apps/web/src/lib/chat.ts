import 'server-only';

// KI-Chat auf dem Server: ein Chat-Dienst pro Prozess, Verlauf in .cortex/chat-<vault>.db (nie im Vault).
// CORTEX_AI=mock spielt die KI ohne Claude (Tests). Der Schlüssel CORTEX_CLAUDE_KEY bleibt auf dem Server.

import { createChatService, openChatStore, type ChatService, type ChatStore } from '@cortex/ai';
import type { Vault } from '@cortex/vault';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { agentStatuses, jobBoard, runAgent } from './agents';
import { repoStatus } from './github';
import { getLagebild } from './lagebild';
import { getMarkets } from './markets';
import { TIME_ZONE, getVault, vaultConfig } from './vault';

// Erhöhen, wenn sich die Schnittstelle des Chat-Dienstes ändert (Dev-Modus ersetzt dann den alten).
const CHAT_VERSION = 4;

const holder = globalThis as unknown as {
  __cortexChat?: { key: string; store: ChatStore; vault: Vault; service: ChatService };
};

export function chatMode(): 'claude' | 'mock' {
  return process.env.CORTEX_AI === 'mock' ? 'mock' : 'claude';
}

export async function getChat(): Promise<ChatService> {
  const vault = await getVault();
  const cfg = vaultConfig();
  const storePath = cfg.dbPath.replace(/index-([^/\\]+)\.db$/, 'chat-$1.db');
  const key = `${storePath}|${chatMode()}|${CHAT_VERSION}`;
  const current = holder.__cortexChat;
  if (current?.key === key && current.vault === vault) return current.service;

  let store = current?.key === key ? current.store : null;
  if (!store) {
    current?.store.close();
    mkdirSync(path.dirname(storePath), { recursive: true });
    store = openChatStore(storePath);
  }
  const service = createChatService({
    vault,
    store,
    timeZone: TIME_ZONE,
    mode: chatMode(),
    inboxDir: process.env.CORTEX_INBOX_DIR?.trim() || undefined,
    // GitHub nur lesend (mit CORTEX_GITHUB=mock erfundene Daten)
    repoStatus,
    markets: getMarkets(),
    lagebild: getLagebild(),
    agents: { board: jobBoard, statuses: agentStatuses },
    // Start erst nach Klick auf den Vorschlag (run_agent)
    runAgent,
  });
  holder.__cortexChat = { key, store, vault, service };
  return service;
}
