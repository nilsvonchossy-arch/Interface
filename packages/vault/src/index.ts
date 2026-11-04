export { createVault, type Vault, type VaultOptions } from './vault';
export { PARSER_VERSION, parseNote, toJsonValue } from './parse';
export { parseTaskLine, statusFromMarker } from './tasks';
export { extractLinks, frontmatterLinks, linkKey } from './links';
export { extractInlineTags, frontmatterTags } from './tags';
export { NOTE_TYPES, isKnownType, noteIssues, type NoteType } from './schema';
export { createIgnoreMatcher, CORTEXIGNORE } from './ignore';
export { VaultIndex, toFtsQuery } from './indexer';
export type * from './types';
