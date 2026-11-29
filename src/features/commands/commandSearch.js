import { COMMANDS, CATEGORY_LABELS } from './commandData.js';

/** Case-insensitive, whitespace-tolerant text normalisation. */
export function normalize(value) {
  return String(value ?? '').toLowerCase().trim();
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * All searchable text for a command: name, description, syntax, category,
 * keywords/topics, flags, examples and use cases.
 */
export function commandHaystack(command) {
  return [
    command.name,
    command.description,
    command.syntax,
    CATEGORY_LABELS[command.category] ?? command.category,
    ...(command.topics ?? []),
    ...(command.flags ?? []).map((flag) => `${flag.flag} ${flag.description}`),
    ...(command.examples ?? []).map((example) => `${example.command} ${example.description}`),
    ...(command.useCases ?? []),
  ].join(' ').toLowerCase();
}

/**
 * Search by command name, keyword, topic, flag or example.
 * Every word in the query must match somewhere (AND), so "file search" finds
 * commands such as find/ls that cover both ideas.
 *
 * @param {string} query
 * @param {string} category — category id or 'all'
 * @param {Array} commands
 */
export function searchCommands(query = '', category = 'all', commands = COMMANDS) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  return commands.filter((command) => {
    if (category && category !== 'all' && command.category !== category) return false;
    if (!tokens.length) return true;
    const haystack = commandHaystack(command);
    return tokens.every((token) => haystack.includes(token));
  });
}

/**
 * Match a command to missions from the live curriculum data. A mission counts
 * as related when its `command` or title mentions the command name or one of
 * the curated mission keys (word-boundary match, so "ls" won't match "false").
 *
 * @param {object} command
 * @param {Array} worlds — worlds payload from UserProgressContext
 */
export function findRelatedMissions(command, worlds = []) {
  const keys = Array.from(new Set([command.name, ...(command.missionKeys ?? [])]))
    .map(normalize)
    .filter(Boolean);
  if (!keys.length) return [];

  const patterns = keys.map((key) => new RegExp(`\\b${escapeRegExp(key)}\\b`, 'i'));

  return (Array.isArray(worlds) ? worlds : []).flatMap((world) =>
    (world?.missions ?? []).map((mission) => ({ ...mission, worldName: world.name }))
  ).filter((mission) => {
    const text = `${mission.command ?? ''} ${mission.title ?? ''}`;
    return patterns.some((pattern) => pattern.test(text));
  }).slice(0, 4);
}
