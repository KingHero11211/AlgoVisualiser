import { describe, expect, it } from 'vitest';
import { categories, enginesByCategory } from '../core/registry';
import {
  categoryByRouteId,
  landingCategories,
  liveCategoryIds,
  routeIdForRegistry,
} from './categories';

describe('landing category mapping', () => {
  it('keeps the eight cards from the design, in order', () => {
    expect(landingCategories.map((card) => card.id)).toEqual([
      'sorting',
      'searching',
      'graphs',
      'recursion',
      'trees',
      'dynamic-programming',
      'linked-lists',
      'stacks-queues',
    ]);
    expect(liveCategoryIds).toEqual([
      'sorting',
      'searching',
      'graphs',
      'recursion',
      'trees',
      'dynamic-programming',
      'linked-lists',
      'stacks-queues',
    ]);
  });

  it('points every live card at a registry category that has algorithms', () => {
    for (const card of landingCategories) {
      if (!card.registryCategory) continue;
      expect(categories, card.id).toContain(card.registryCategory);
      expect(enginesByCategory(card.registryCategory).length, card.id).toBeGreaterThan(0);
      expect(routeIdForRegistry(card.registryCategory)).toBe(card.id);
    }
  });

  it('gives every registry category a working route', () => {
    for (const category of categories) {
      const card = categoryByRouteId(routeIdForRegistry(category));
      expect(card?.registryCategory, category).toBe(category);
    }
  });

  it('has no coming-soon topics left', () => {
    const comingSoon = landingCategories
      .filter((card) => card.registryCategory === null)
      .map((card) => card.id);
    expect(comingSoon).toEqual([]);
    expect(categoryByRouteId('trees')?.registryCategory).toBe('Trees');
  });

  it('reports unknown routes as unknown', () => {
    expect(categoryByRouteId('not-a-topic')).toBeUndefined();
    expect(categoryByRouteId(undefined)).toBeUndefined();
  });
});
