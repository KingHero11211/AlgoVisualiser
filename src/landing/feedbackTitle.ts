export type FeedbackKind = 'Feature idea' | 'Review';

const TITLE_LENGTH = 48;

/**
 * Short title for the GitHub issue, so each idea or review is easy to tell
 * apart in the issue list. Long text is cut at a word boundary.
 */
export function makeTitle(kind: FeedbackKind, text: string, name: string) {
  const label = kind === 'Review' ? 'Review' : 'Idea';
  const words = text.trim().replace(/\s+/g, ' ');
  const cut = words.slice(0, TITLE_LENGTH).replace(/\s+\S*$/, '');
  const snippet = words.length > TITLE_LENGTH ? `${cut || words.slice(0, TITLE_LENGTH)}…` : words;
  const who = name.trim();
  if (!snippet) return `${label} from the site`;
  return who ? `${label}: ${snippet} (${who})` : `${label}: ${snippet}`;
}
