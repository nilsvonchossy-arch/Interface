export { createVault, type Vault, type VaultOptions } from './vault';
export { PARSER_VERSION, parseNote, toJsonValue } from './parse';
export { parseTaskLine, statusFromMarker } from './tasks';
export { appendTaskRow, dueFromCell, firstDate, parseTableTasks, replaceCell, splitRow } from './table-tasks';
export { extractLinks, frontmatterLinks, linkKey } from './links';
export { extractInlineTags, frontmatterTags } from './tags';
export { NOTE_TYPES, isKnownType, noteIssues, type NoteType } from './schema';
export { CORTEX_TYPES, projectStatus, resolveType, taskStatusFromText, type CortexType, type ProjectStatus } from './typemap';
export { parseGoals, type GoalItem, type GoalSection, type GoalsFile } from './goals';
export {
  deadlineEvents,
  findNewestIcs,
  parseIcs,
  type CalendarEvent,
  type CalendarRange,
  type CalendarSourceInfo,
} from './calendar';
export {
  buildCourses,
  buildGoalNotes,
  buildProjects,
  courseDates,
  dateLabel,
  projectTasks,
  type CourseDate,
  type CourseView,
  type GoalNoteView,
  type ProjectView,
} from './views';
export { frontmatterSetSchema, setFrontmatter, yamlScalar, type FrontmatterSet } from './frontmatter';
export {
  WriteError,
  frontmatterUpdateSchema,
  taskCreateSchema,
  relPathSchema,
  sha256,
  taskUpdateSchema,
  todayIn,
  toggledLine,
  writeRequestSchema,
  type FrontmatterUpdate,
  type TaskCreate,
  type TaskUpdate,
  type WriteErrorCode,
  type WriteRequest,
  type WriteResult,
} from './write';
export { HistoryError, createHistory, type History } from './history';
export { createIgnoreMatcher, CORTEXIGNORE } from './ignore';
export { VaultIndex, toFtsQuery } from './indexer';
export type * from './types';
