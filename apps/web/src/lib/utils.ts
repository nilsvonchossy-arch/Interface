import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge muss die eigenen Schriftgrößen kennen, sonst hält es „text-ui“ für eine Farbe
// und wirft es neben „text-fg-2“ hinaus.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['ui', '2xs', 'title', 'metric'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
