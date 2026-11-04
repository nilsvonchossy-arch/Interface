// Oberflächen-Einstellungen, die im Cookie liegen, damit der Server sie schon beim ersten Rendern kennt
// (kein Aufblitzen). Hell/Dunkel regelt next-themes.

export const COOKIE = {
  dock: 'cortex-dock',
} as const;

export interface UiPrefs {
  dockOpen: boolean;
}

export const DEFAULT_PREFS: UiPrefs = { dockOpen: true };

export function parseFlag(value: string | undefined, fallback: boolean): boolean {
  if (value === '1') return true;
  if (value === '0') return false;
  return fallback;
}

export function writePrefCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}
