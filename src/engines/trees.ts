import type {
  AlgorithmEngine,
  AlgorithmInput,
  Highlight,
  Jump,
  TreeEdge,
  TreeNode,
  TreeSnapshot,
} from '../core/types';
import { createRecorder } from './recorder';
import { asArrayInput } from './sorting';

interface Node {
  id: string;
  value: number;
  left: Node | null;
  right: Node | null;
}

const X_STEP = 72;
const Y_STEP = 92;
let nodeSeq = 0;

function makeNode(value: number): Node {
  nodeSeq += 1;
  return { id: `t${nodeSeq}`, value, left: null, right: null };
}

function mark(id: string, role: Highlight['role'] = 'active'): Highlight {
  return { target: 'node', id, role };
}

/**
 * In-order position gives every node a left-to-right slot and depth gives its
 * row, so a node is always drawn to the left of larger values.
 */
function treeSnapshot(root: Node | null): TreeSnapshot {
  const nodes: TreeNode[] = [];
  let slot = 0;
  const place = (node: Node | null, depth: number) => {
    if (!node) return;
    place(node.left, depth + 1);
    nodes.push({ id: node.id, value: node.value, x: slot * X_STEP, y: depth * Y_STEP });
    slot += 1;
    place(node.right, depth + 1);
  };
  place(root, 0);

  const edges: TreeEdge[] = [];
  const link = (node: Node | null) => {
    if (!node) return;
    if (node.left) edges.push({ id: `${node.id}-${node.left.id}`, from: node.id, to: node.left.id });
    if (node.right) edges.push({ id: `${node.id}-${node.right.id}`, from: node.id, to: node.right.id });
    link(node.left);
    link(node.right);
  };
  link(root);

  return { kind: 'tree', nodes, edges };
}

function countNodes(node: Node | null): number {
  if (!node) return 0;
  return 1 + countNodes(node.left) + countNodes(node.right);
}

function insertValue(root: Node | null, value: number): Node {
  if (!root) return makeNode(value);
  if (value < root.value) root.left = insertValue(root.left, value);
  else if (value > root.value) root.right = insertValue(root.right, value);
  return root;
}

function buildTree(values: number[]): Node | null {
  let root: Node | null = null;
  for (const value of values) root = insertValue(root, value);
  return root;
}

function validateTreeInput(input: AlgorithmInput): string | null {
  const values = asArrayInput(input).values;
  if (values.length === 0) return 'Add at least one value to build the tree.';
  if (values.length > 15) return 'Keep the tree at 15 values or fewer.';
  if (values.some((value) => !Number.isFinite(value))) return 'Every entry must be a finite number.';
  return null;
}

export const bstInsert: AlgorithmEngine = {
  meta: {
    id: 'bst-insert',
    name: 'BST Insert',
    category: 'Trees',
    summary: 'Compares each value with the nodes on the way down and attaches it at the first empty child slot.',
    time: 'O(log n) average, O(n) worst',
    space: 'O(n)',
    inputKind: 'array',
    pseudocode: [
      'insert(node, value):',
      '    if node is empty: return new node(value)',
      '    if value == node.value: return node',
      '    if value < node.value:',
      '        node.left = insert(node.left, value)',
      '    else:',
      '        node.right = insert(node.right, value)',
      '    return node',
    ],
  },
  validate: validateTreeInput,
  run(input) {
    const values = asArrayInput(input).values;
    let root: Node | null = null;
    let jump: Jump | undefined;
    let focus: string | undefined;
    const rec = createRecorder(() => ({ ...treeSnapshot(root), jump }));

    const moveTo = (from: string | undefined, to: string) => {
      jump = from && from !== to ? { from, to } : undefined;
      focus = to;
    };

    const insert = (node: Node, value: number): void => {
      rec.count('comparisons');
      if (value === node.value) {
        moveTo(focus, node.id);
        rec.add('compare', 2, `${value} is already in the tree, skip it.`, [mark(node.id, 'muted')]);
        return;
      }
      const goLeft = value < node.value;
      moveTo(focus, node.id);
      rec.add(
        'compare',
        goLeft ? 3 : 5,
        `${value} is ${goLeft ? 'smaller' : 'larger'} than ${node.value}, go ${goLeft ? 'left' : 'right'}.`,
        [mark(node.id, 'compare')],
      );
      const child = goLeft ? node.left : node.right;
      if (!child) {
        const created = makeNode(value);
        if (goLeft) node.left = created;
        else node.right = created;
        rec.count('writes');
        moveTo(node.id, created.id);
        rec.add(
          'set',
          goLeft ? 4 : 6,
          `Insert ${value} as the ${goLeft ? 'left' : 'right'} child of ${node.value}.`,
          [mark(created.id, 'active'), mark(node.id, 'compare')],
        );
        return;
      }
      insert(child, value);
    };

    rec.add('visit', 0, `Insert ${values.length} value${values.length === 1 ? '' : 's'} into an empty tree.`);
    for (const value of values) {
      if (!root) {
        root = makeNode(value);
        jump = undefined;
        focus = root.id;
        rec.count('writes');
        rec.add('set', 1, `${value} becomes the root.`, [mark(root.id, 'active')]);
      } else {
        insert(root, value);
      }
    }

    const size = countNodes(root);
    rec.add('done', 7, `Tree holds ${size} distinct value${size === 1 ? '' : 's'}.`);
    return rec.steps;
  },
};

type TraversalOrder = 'inorder' | 'preorder' | 'postorder';

interface TraversalConfig {
  id: string;
  name: string;
  summary: string;
  pseudocode: string[];
  /** Pseudocode line highlighted when a node is recorded, and when the walk ends. */
  recordLine: number;
  doneLine: number;
  recordWhen: 'before' | 'between' | 'after';
}

const TRAVERSALS: Record<TraversalOrder, TraversalConfig> = {
  inorder: {
    id: 'bst-inorder',
    name: 'In-order Traversal',
    summary:
      'Walks left, records the node, then walks right, so a binary search tree comes out in sorted order.',
    pseudocode: [
      'traverse(node):',
      '    if node is empty: return',
      '    traverse(node.left)',
      '    record node.value',
      '    traverse(node.right)',
    ],
    recordLine: 3,
    doneLine: 4,
    recordWhen: 'between',
  },
  preorder: {
    id: 'bst-preorder',
    name: 'Pre-order Traversal',
    summary: 'Records each node before its subtrees, so every parent appears before its children.',
    pseudocode: [
      'traverse(node):',
      '    if node is empty: return',
      '    record node.value',
      '    traverse(node.left)',
      '    traverse(node.right)',
    ],
    recordLine: 2,
    doneLine: 3,
    recordWhen: 'before',
  },
  postorder: {
    id: 'bst-postorder',
    name: 'Post-order Traversal',
    summary: 'Walks both subtrees before recording the node, so children always come before their parent.',
    pseudocode: [
      'traverse(node):',
      '    if node is empty: return',
      '    traverse(node.left)',
      '    traverse(node.right)',
      '    record node.value',
    ],
    recordLine: 4,
    doneLine: 4,
    recordWhen: 'after',
  },
};

function traversalEngine(order: TraversalOrder): AlgorithmEngine {
  const config = TRAVERSALS[order];
  return {
    meta: {
      id: config.id,
      name: config.name,
      category: 'Trees',
      summary: config.summary,
      time: 'O(n)',
      space: 'O(n)',
      inputKind: 'array',
      pseudocode: config.pseudocode,
    },
    validate: validateTreeInput,
    run(input) {
      const values = asArrayInput(input).values;
      const root = buildTree(values);
      let jump: Jump | undefined;
      let lastRecorded: string | undefined;
      const rec = createRecorder(() => ({ ...treeSnapshot(root), jump }));
      const output: number[] = [];
      const visited: Highlight[] = [];

      const record = (node: Node) => {
        jump = lastRecorded && lastRecorded !== node.id ? { from: lastRecorded, to: node.id } : undefined;
        lastRecorded = node.id;
        output.push(node.value);
        rec.count('visited');
        rec.add('visit', config.recordLine, `Record ${node.value}. Output so far: ${output.join(', ')}.`, [
          mark(node.id, 'active'),
          ...visited,
        ]);
        visited.push(mark(node.id, 'done'));
      };

      const walk = (node: Node | null) => {
        if (!node) return;
        if (config.recordWhen === 'before') record(node);
        walk(node.left);
        if (config.recordWhen === 'between') record(node);
        walk(node.right);
        if (config.recordWhen === 'after') record(node);
      };

      rec.add('visit', 0, `Build a tree from ${values.length} insert${values.length === 1 ? '' : 's'}, then walk it.`);
      walk(root);
      rec.add('done', config.doneLine, `Traversal finished: ${output.join(', ')}.`, visited);
      return rec.steps;
    },
  };
}

export const bstInorder = traversalEngine('inorder');
export const bstPreorder = traversalEngine('preorder');
export const bstPostorder = traversalEngine('postorder');

function validateSearchInput(input: AlgorithmInput): string | null {
  const { values, target } = asArrayInput(input);
  if (values.length === 0) return 'Add at least one value to build the tree.';
  if (values.length > 15) return 'Keep the tree at 15 values or fewer.';
  if (values.some((value) => !Number.isFinite(value))) return 'Every entry must be a finite number.';
  if (target === undefined || !Number.isFinite(target)) return 'Enter a target value to search for.';
  return null;
}

/**
 * The values build the tree and the separate target is what the search looks
 * for, so it can also miss and be watched hitting an empty child.
 */
export const bstSearch: AlgorithmEngine = {
  meta: {
    id: 'bst-search',
    name: 'BST Search',
    category: 'Trees',
    summary:
      'Compares the target with each node and follows a single child downwards, stopping when it matches or the next child is empty.',
    time: 'O(log n) average, O(n) worst',
    space: 'O(1)',
    inputKind: 'arrayWithTarget',
    pseudocode: [
      'node = root',
      'while node is not empty:',
      '    if target == node.value: return node',
      '    if target < node.value:',
      '        node = node.left',
      '    else:',
      '        node = node.right',
      'return null',
    ],
  },
  validate: validateSearchInput,
  run(input) {
    const { values: treeValues, target = 0 } = asArrayInput(input);
    const root = buildTree(treeValues);
    let jump: Jump | undefined;
    let focus: string | undefined;
    const rec = createRecorder(() => ({ ...treeSnapshot(root), jump }));
    const path: Highlight[] = [];
    let comparisons = 0;

    rec.add(
      'visit',
      0,
      `Build a tree from ${treeValues.length} value${treeValues.length === 1 ? '' : 's'}, then search for ${target}.`,
    );

    let node = root;
    let depth = 0;
    while (node) {
      comparisons += 1;
      rec.count('comparisons');
      const reached = node;
      jump = focus && focus !== reached.id ? { from: focus, to: reached.id } : undefined;
      focus = reached.id;

      if (target === reached.value) {
        rec.add('done', 2, `Found ${target} at depth ${depth} after ${comparisons} comparison${comparisons === 1 ? '' : 's'}.`, [
          mark(reached.id, 'active'),
          ...path,
        ]);
        return rec.steps;
      }

      const goLeft = target < reached.value;
      rec.add(
        'compare',
        goLeft ? 3 : 5,
        `${target} is ${goLeft ? 'smaller' : 'larger'} than ${reached.value}, look ${goLeft ? 'left' : 'right'}.`,
        [mark(reached.id, 'compare'), ...path],
      );
      path.push(mark(reached.id, 'done'));

      const child = goLeft ? reached.left : reached.right;
      if (!child) {
        rec.add(
          'done',
          7,
          `${target} is not in the tree: ${reached.value} has no ${goLeft ? 'left' : 'right'} child.`,
          [mark(reached.id, 'active'), ...path],
        );
        return rec.steps;
      }
      node = child;
      depth += 1;
    }

    rec.add('done', 7, `The tree is empty, so ${target} is not in it.`);
    return rec.steps;
  },
};
