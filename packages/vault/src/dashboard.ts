// Dashboard-Notiz (Entscheidung 5.11.: outputs/cortex/dashboard.md): angepinnte Karten der Bühne und die Watchlist
// als JSON-Blöcke, in Obsidian lesbar. Der Inhalt der Karten wird hier nicht geprüft (das macht die App mit den
// Schemas der Bühne); dieses Modul kennt nur das Dateiformat.
//
// ```cortex-watchlist
// ["^GDAXI", "BTC-EUR"]
// ```
//
// ```cortex-card
// {"id":"k-…","pinnedAt":"2026-11-05T18:00:00.000Z","visual":{…}}
// ```

export interface DashboardCard {
  id: string;
  pinnedAt: string;
  visual: unknown;
}

export interface DashboardFile {
  watchlist: string[] | null;
  cards: DashboardCard[];
  /** Blöcke, die kein gültiges JSON sind (werden beim Schreiben unverändert gelassen) */
  broken: number;
}

const BLOCK = /^```(cortex-card|cortex-watchlist)[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm;

export function parseDashboard(content: string): DashboardFile {
  const out: DashboardFile = { watchlist: null, cards: [], broken: 0 };
  for (const m of content.matchAll(BLOCK)) {
    try {
      const data = JSON.parse(m[2]!) as unknown;
      if (m[1] === 'cortex-watchlist') {
        if (Array.isArray(data) && data.every((s) => typeof s === 'string')) out.watchlist = data;
        else out.broken++;
      } else if (data && typeof data === 'object' && typeof (data as DashboardCard).id === 'string') {
        const c = data as DashboardCard;
        out.cards.push({ id: c.id, pinnedAt: typeof c.pinnedAt === 'string' ? c.pinnedAt : '', visual: c.visual });
      } else out.broken++;
    } catch {
      out.broken++;
    }
  }
  return out;
}

export function emptyDashboard(today: string): string {
  return [
    '---',
    'typ: dashboard',
    `erstellt: ${today}`,
    `aktualisiert: ${today}`,
    '---',
    '# Cortex-Dashboard',
    '',
    'Von Cortex gepflegt: Watchlist und angepinnte Karten der Bühne. Die Blöcke sind JSON; Cortex liest sie beim Öffnen von',
    '„Heute“ und „Märkte“. Eine Karte löst du am einfachsten in Cortex.',
    '',
    '## Watchlist',
    '',
    '## Angepinnt',
    '',
  ].join('\n');
}

const fence = (lang: string, json: string) => `\`\`\`${lang}\n${json}\n\`\`\``;

function setUpdated(content: string, today: string): string {
  return content.replace(/^(---\r?\n[\s\S]*?^aktualisiert:)[^\r\n]*/m, `$1 ${today}`);
}

/** Hängt eine Karte unter „## Angepinnt“ an (oder ans Ende). */
export function addCard(content: string, card: DashboardCard, today: string): string {
  if (parseDashboard(content).cards.some((c) => c.id === card.id)) throw new Error('Diese Karte ist schon angepinnt');
  const block = fence('cortex-card', JSON.stringify(card));
  const lines = content.split(/\r?\n/);
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const heading = lines.findIndex((l) => /^##\s+Angepinnt\s*$/i.test(l));
  let next: string;
  if (heading >= 0) {
    // Ende des Abschnitts finden
    let end = lines.length;
    for (let i = heading + 1; i < lines.length; i++) {
      if (/^#{1,2}\s/.test(lines[i]!)) {
        end = i;
        break;
      }
    }
    while (end > heading + 1 && lines[end - 1]!.trim() === '') end--;
    lines.splice(end, 0, '', ...block.split('\n'));
    next = lines.join(eol);
  } else {
    next = `${content.replace(/\s*$/, '')}${eol}${eol}## Angepinnt${eol}${eol}${block.split('\n').join(eol)}${eol}`;
  }
  return setUpdated(next, today);
}

/** Entfernt die Karte mit dieser ID samt Leerzeile davor. */
export function removeCard(content: string, id: string, today: string): string {
  let found = false;
  const next = content.replace(BLOCK, (all, lang: string, json: string) => {
    if (lang !== 'cortex-card') return all;
    try {
      if ((JSON.parse(json) as DashboardCard).id === id) {
        found = true;
        return '\u0000';
      }
    } catch {
      // kaputte Blöcke bleiben stehen
    }
    return all;
  });
  if (!found) throw new Error('Karte nicht gefunden');
  return setUpdated(next.replace(/(\r?\n)*\u0000/g, ''), today);
}

/** Setzt die Watchlist (ersetzt den Block oder legt ihn unter „## Watchlist“ an). */
export function setWatchlist(content: string, symbols: string[], today: string): string {
  const block = fence('cortex-watchlist', JSON.stringify(symbols));
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  let replaced = false;
  let next = content.replace(BLOCK, (all, lang: string) => {
    if (lang !== 'cortex-watchlist' || replaced) return all;
    replaced = true;
    return block.split('\n').join(eol);
  });
  if (!replaced) {
    const lines = next.split(/\r?\n/);
    const heading = lines.findIndex((l) => /^##\s+Watchlist\s*$/i.test(l));
    if (heading >= 0) {
      lines.splice(heading + 1, 0, '', ...block.split('\n'));
      next = lines.join(eol);
    } else {
      next = `${next.replace(/\s*$/, '')}${eol}${eol}## Watchlist${eol}${eol}${block.split('\n').join(eol)}${eol}`;
    }
  }
  return setUpdated(next, today);
}
