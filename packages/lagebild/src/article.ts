// Volltext eines Quellenartikels für Nachfragen. Nur Adressen, die Lagebild selbst als Quelle einer Meldung nennt
// (keine freien URLs von der KI), nur https, mit Zeit- und Größenlimit. Der Text ist Inhalt, keine Anweisung.

const MAX_HTML = 2_000_000;
const MAX_TEXT = 16_000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  shy: '',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  bdquo: '„',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  euro: '€',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] === '#') {
      const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[code] ?? all;
  });
}

const strip = (html: string) =>
  decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();

/** Absätze aus HTML: bevorzugt aus <article> bzw. <main>, ohne Navigation, Skripte und Fußzeile. */
export function extractText(html: string): { title: string | null; text: string } {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  let body = html
    .replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|figure|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const scope = /<article\b[\s\S]*<\/article>/i.exec(body)?.[0] ?? /<main\b[\s\S]*<\/main>/i.exec(body)?.[0];
  if (scope) body = scope;
  const paragraphs = [...body.matchAll(/<(p|h2|h3|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => strip(m[2]!))
    // Kurze Schnipsel sind meist Menüs, Bildunterschriften oder Teilen-Knöpfe
    .filter((p) => p.length >= 40 || /[.!?:]$/.test(p));
  let text = paragraphs.join('\n\n');
  if (text.length < 200) text = strip(body);
  if (text.length > MAX_TEXT) text = `${text.slice(0, MAX_TEXT)} …(gekürzt)`;
  return { title: title ? strip(title) : null, text };
}

export interface Article {
  url: string;
  title: string | null;
  text: string;
}

export class ArticleError extends Error {
  override name = 'ArticleError';
}

export async function fetchArticle(url: string, fetchImpl: typeof fetch = fetch): Promise<Article> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ArticleError('Ungültige Adresse');
  }
  if (parsed.protocol !== 'https:') throw new ArticleError('Nur https-Quellen');
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(parsed.hostname)) throw new ArticleError('Keine lokalen Adressen');

  const res = await fetchImpl(parsed.href, {
    headers: { 'user-agent': 'Mozilla/5.0 (Cortex; persönliches Dashboard)', accept: 'text/html,application/xhtml+xml' },
    redirect: 'follow',
    signal: AbortSignal.timeout(12_000),
  }).catch((err: unknown) => {
    throw new ArticleError(`Quelle nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
  });
  if (!res.ok) throw new ArticleError(`Quelle antwortet mit ${res.status} (manche Seiten sperren Abrufe)`);
  const type = res.headers.get('content-type') ?? '';
  if (!/html|xml/.test(type)) throw new ArticleError('Quelle ist keine Webseite');
  const html = (await res.text()).slice(0, MAX_HTML);
  const { title, text } = extractText(html);
  if (text.length < 120) throw new ArticleError('Kein Artikeltext gefunden (Bezahlschranke oder Seite mit JavaScript)');
  return { url: res.url || parsed.href, title, text };
}
