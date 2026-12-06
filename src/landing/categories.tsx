import type { ReactNode } from 'react';
import type { AlgorithmCategory } from '../core/types';

/**
 * The eight topic cards from the landing-page design.
 *
 * `registryCategory` is the mapping onto the engine registry. Every card now
 * points at one; the type keeps the nullable case for future topics.
 */
export interface LandingCategory {
  id: string;
  title: string;
  description: string;
  /** CSS custom-property reference, e.g. `var(--pink)`. */
  color: string;
  chips: string[];
  icon: ReactNode;
  registryCategory: AlgorithmCategory | null;
}

export const landingCategories: LandingCategory[] = [
  {
    id: 'sorting',
    title: 'Sorting',
    description: 'Watch bars swap places until everything is in order.',
    color: 'var(--pink)',
    chips: ['Bubble', 'Merge', 'Quick'],
    registryCategory: 'Sorting',
    icon: (
      <>
        <rect x="6" y="38" width="10" height="22" rx="3" />
        <rect x="21" y="22" width="10" height="38" rx="3" />
        <rect x="36" y="46" width="10" height="14" rx="3" />
        <rect x="51" y="8" width="10" height="52" rx="3" />
      </>
    ),
  },
  {
    id: 'searching',
    title: 'Searching',
    description: 'See how linear and binary search close in on a value.',
    color: 'var(--sun)',
    chips: ['Linear', 'Binary'],
    registryCategory: 'Searching',
    icon: (
      <>
        <circle cx="28" cy="28" r="18" fill="none" stroke="#1B1340" strokeWidth="7" />
        <path d="M42 42 L60 60" stroke="#1B1340" strokeWidth="8" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'graphs',
    title: 'Graphs',
    description: 'Follow BFS, DFS and Dijkstra across nodes and edges.',
    color: 'var(--mint)',
    chips: ['BFS', 'DFS', 'Dijkstra'],
    registryCategory: 'Graphs',
    icon: (
      <>
        <path
          d="M14 16 L50 12 M14 16 L30 50 M50 12 L30 50 M50 12 L56 46"
          stroke="#1B1340"
          strokeWidth="4"
          fill="none"
        />
        <circle cx="14" cy="16" r="8" />
        <circle cx="50" cy="12" r="8" />
        <circle cx="30" cy="50" r="8" />
        <circle cx="56" cy="46" r="6" />
      </>
    ),
  },
  {
    id: 'recursion',
    title: 'Recursion',
    description: 'Watch the call stack grow, then unwind with the answer.',
    color: 'var(--sky)',
    chips: ['Factorial', 'Fibonacci'],
    registryCategory: 'Recursion',
    icon: (
      <>
        <rect x="4" y="4" width="56" height="56" rx="10" opacity=".35" />
        <rect x="14" y="14" width="36" height="36" rx="8" opacity=".6" />
        <rect x="24" y="24" width="16" height="16" rx="5" />
      </>
    ),
  },
  {
    id: 'trees',
    title: 'Trees',
    description: 'Insert, search and traverse binary search trees.',
    color: 'var(--orange)',
    chips: ['Insert', 'Search', 'Traversals'],
    registryCategory: 'Trees',
    icon: (
      <>
        <path
          d="M32 12 L16 34 M32 12 L48 34 M16 34 L8 54 M16 34 L24 54 M48 34 L40 54 M48 34 L56 54"
          stroke="#1B1340"
          strokeWidth="4"
          fill="none"
        />
        <circle cx="32" cy="12" r="8" />
        <circle cx="16" cy="34" r="7" />
        <circle cx="48" cy="34" r="7" />
        <circle cx="8" cy="54" r="5" />
        <circle cx="24" cy="54" r="5" />
        <circle cx="40" cy="54" r="5" />
        <circle cx="56" cy="54" r="5" />
      </>
    ),
  },
  {
    id: 'dynamic-programming',
    title: 'Dynamic programming',
    description: 'Fill the table cell by cell and see subproblems reused.',
    color: 'var(--violet)',
    chips: ['Knapsack', 'LCS'],
    registryCategory: 'Dynamic Programming',
    icon: (
      <>
        <rect x="6" y="6" width="16" height="16" rx="3" />
        <rect x="24" y="6" width="16" height="16" rx="3" opacity=".5" />
        <rect x="42" y="6" width="16" height="16" rx="3" opacity=".5" />
        <rect x="6" y="24" width="16" height="16" rx="3" opacity=".5" />
        <rect x="24" y="24" width="16" height="16" rx="3" />
        <rect x="42" y="24" width="16" height="16" rx="3" opacity=".5" />
        <rect x="6" y="42" width="16" height="16" rx="3" opacity=".5" />
        <rect x="24" y="42" width="16" height="16" rx="3" opacity=".5" />
        <rect x="42" y="42" width="16" height="16" rx="3" />
      </>
    ),
  },
  {
    id: 'linked-lists',
    title: 'Linked lists',
    description: 'Follow pointers as nodes are added, removed and reversed.',
    color: 'var(--pink)',
    chips: ['Insert', 'Reverse'],
    registryCategory: 'Linked Lists',
    icon: (
      <>
        <rect x="2" y="24" width="16" height="16" rx="4" />
        <rect x="24" y="24" width="16" height="16" rx="4" />
        <rect x="46" y="24" width="16" height="16" rx="4" />
        <path d="M18 32 H24 M40 32 H46" stroke="#1B1340" strokeWidth="4" />
      </>
    ),
  },
  {
    id: 'stacks-queues',
    title: 'Stacks and queues',
    description: 'Push, pop, enqueue and dequeue, one operation at a time.',
    color: 'var(--mint)',
    chips: ['Stack', 'Queue'],
    registryCategory: 'Stacks & Queues',
    icon: (
      <>
        <rect x="12" y="8" width="40" height="12" rx="4" />
        <rect x="12" y="25" width="40" height="12" rx="4" opacity=".6" />
        <rect x="12" y="42" width="40" height="12" rx="4" opacity=".35" />
      </>
    ),
  },
];

/** Route ids that open a real, working visualizer. */
export const liveCategoryIds = landingCategories
  .filter((category) => category.registryCategory !== null)
  .map((category) => category.id);

export function categoryByRouteId(routeId: string | undefined): LandingCategory | undefined {
  return landingCategories.find((category) => category.id === routeId);
}

/** The route id used for a registry category, e.g. `Graphs` -> `graphs`. */
export function routeIdForRegistry(category: AlgorithmCategory): string {
  const match = landingCategories.find((candidate) => candidate.registryCategory === category);
  return match ? match.id : liveCategoryIds[0];
}
