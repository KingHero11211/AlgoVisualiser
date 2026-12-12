import { describe, expect, it } from 'vitest';
import { makeTitle } from './feedbackTitle';

describe('feedback issue title', () => {
  it('keeps short text as it is', () => {
    expect(makeTitle('Feature idea', 'Add a heatmap', '')).toBe('Idea: Add a heatmap');
    expect(makeTitle('Review', 'The trace player is clear', '')).toBe(
      'Review: The trace player is clear',
    );
  });

  it('cuts long text at a word boundary', () => {
    const title = makeTitle('Feature idea', 'Please add a bar chart view for recursion depth here', '');
    expect(title).toBe('Idea: Please add a bar chart view for recursion depth…');
    expect(title.endsWith('…')).toBe(true);
    expect(title).not.toContain('  ');
  });

  it('hard-cuts one very long word', () => {
    expect(makeTitle('Review', 'a'.repeat(80), '')).toBe(`Review: ${'a'.repeat(48)}…`);
  });

  it('copes with spaces only', () => {
    expect(makeTitle('Feature idea', '   \n\t ', '')).toBe('Idea from the site');
    expect(makeTitle('Review', '   ', 'Aarav')).toBe('Review from the site');
  });

  it('adds the name, and drops it when there is no text', () => {
    expect(makeTitle('Review', 'Fast and clear', '  Aarav ')).toBe('Review: Fast and clear (Aarav)');
    expect(makeTitle('Review', '', 'Aarav')).toBe('Review from the site');
  });
});
