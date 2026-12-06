import type { AlgorithmCategory, AlgorithmEngine } from './types';
import { bubbleSort, insertionSort, mergeSort, quickSort, selectionSort } from '../engines/sorting';
import { binarySearch, linearSearch } from '../engines/searching';
import { bfs, dfs, dijkstra } from '../engines/graphs';
import { bstInorder, bstInsert, bstPostorder, bstPreorder, bstSearch } from '../engines/trees';
import { factorial, fibonacci } from '../engines/recursion';
import { knapsack, lcs } from '../engines/dp';
import { listInsert, listReverse } from '../engines/lists';
import { queueEnqueueDequeue, stackPushPop } from '../engines/stacks';

export const engines: AlgorithmEngine[] = [
  bubbleSort,
  selectionSort,
  insertionSort,
  mergeSort,
  quickSort,
  linearSearch,
  binarySearch,
  bfs,
  dfs,
  dijkstra,
  bstInsert,
  bstSearch,
  bstInorder,
  bstPreorder,
  bstPostorder,
  factorial,
  fibonacci,
  knapsack,
  lcs,
  listInsert,
  listReverse,
  stackPushPop,
  queueEnqueueDequeue,
];

export const categories: AlgorithmCategory[] = [
  'Sorting',
  'Searching',
  'Graphs',
  'Trees',
  'Recursion',
  'Dynamic Programming',
  'Linked Lists',
  'Stacks & Queues',
];

export function enginesByCategory(category: AlgorithmCategory): AlgorithmEngine[] {
  return engines.filter((engine) => engine.meta.category === category);
}

export function getEngine(id: string): AlgorithmEngine {
  return engines.find((engine) => engine.meta.id === id) ?? engines[0];
}
