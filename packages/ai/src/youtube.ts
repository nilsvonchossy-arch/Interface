// YouTube-Adresse → Video-ID. Ohne Abhängigkeiten, damit der Browser dafür nicht Zod mitladen muss
// (Einstieg @cortex/ai/youtube).

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return /^[\w-]{11}$/.test(u.pathname.slice(1)) ? u.pathname.slice(1) : null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const id = u.searchParams.get('v') ?? /^\/(embed|shorts)\/([\w-]{11})/.exec(u.pathname)?.[2] ?? null;
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }
  } catch {
    return null;
  }
  return null;
}
