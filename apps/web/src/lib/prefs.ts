// Oberflächen-Einstellungen, die im Cookie liegen, damit der Server sie schon beim ersten Rendern kennt
// (kein Aufblitzen). Hell/Dunkel regelt next-themes.

export const ACCENTS = ['indigo', 'koralle', 'mint'] as const;
export type Accent = (typeof ACCENTS)[number];

export const ACCENT_LABEL: Record<Accent, string> = { indigo: 'Indigo', koralle: 'Koralle', mint: 'Mint' };

export const COOKIE = {
  accent: 'cortex-accent',
  dock: 'cortex-dock',
  sidebar: 'cortex-sidebar',
} as const;

export interface UiPrefs {
  accent: Accent;
  dockOpen: boolean;
  sidebarCollapsed: boolean;
}

export const DEFAULT_PREFS: UiPrefs = { accent: 'indigo', dockOpen: true, sidebarCollapsed: false };

export function parseAccent(value: string | undefined): Accent {
  return ACCENTS.includes(value as Accent) ? (value as Accent) : DEFAULT_PREFS.accent;
}

export function parseFlag(value: string | undefined, fallback: boolean): boolean {
  if (value === '1') return true;
  if (value === '0') return false;
  return fallback;
}

export function writePrefCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}
