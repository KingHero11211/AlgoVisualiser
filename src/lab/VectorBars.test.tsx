// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VectorBars } from './VectorBars';

function barValues(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.vector-bar-value')).map((node) => node.textContent ?? '');
}

describe('VectorBars', () => {
  it('draws one bar per number in a Python list', () => {
    const { container } = render(<VectorBars variables={{ nums: '[5, 2, 4, 1]' }} previous={null} />);

    expect(container.querySelector('h3')?.textContent).toBe('Values');
    expect(barValues(container)).toEqual(['5', '2', '4', '1']);
  });

  it('still draws a C++ vector', () => {
    const { container } = render(<VectorBars variables={{ nums: '{5, 2, 4, 1}' }} previous={null} />);

    expect(barValues(container)).toEqual(['5', '2', '4', '1']);
  });

  it('marks a bar that changed since the previous step', () => {
    const { container } = render(
      <VectorBars variables={{ nums: '[5, 2, 1, 4]' }} previous={{ nums: '[5, 2, 4, 1]' }} />,
    );

    expect(container.querySelectorAll('.vector-bar.is-moved')).toHaveLength(2);
  });

  it('ignores values that are not numeric sequences', () => {
    const { container } = render(
      <VectorBars
        variables={{ name: '"ada"', nums: '["a", "b"]', scores: '{ada: 1}', empty: '[]', count: '3' }}
        previous={null}
      />,
    );

    expect(barValues(container)).toEqual([]);
    expect(container.textContent).toContain('Empty.');
  });

  it('draws nothing when there is no list or vector', () => {
    const { container } = render(<VectorBars variables={{ name: '"ada"', count: '3' }} previous={null} />);

    expect(container.firstChild).toBeNull();
  });
});
