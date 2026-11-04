// .cortexignore (Syntax wie .gitignore) nimmt Notizen aus Index und KI-Kontext heraus.
// Versteckte Ordner und Dateien (.obsidian, .git, .trash …) ignoriert Cortex immer, wie Obsidian.

import ignore from 'ignore';

export const CORTEXIGNORE = '.cortexignore';

const ALWAYS = ['node_modules/'];

export type IgnoreMatcher = (relPath: string, isDir?: boolean) => boolean;

export function createIgnoreMatcher(cortexignore = ''): IgnoreMatcher {
  const ig = ignore().add(ALWAYS).add(cortexignore);
  return (relPath, isDir = false) => {
    const rel = relPath
      .replace(/\\/g, '/')
      .replace(/^\.\/+/, '')
      .replace(/\/+$/, '');
    if (!rel) return false;
    if (rel.split('/').some((segment) => segment.startsWith('.'))) return true;
    return ig.ignores(isDir ? `${rel}/` : rel);
  };
}
