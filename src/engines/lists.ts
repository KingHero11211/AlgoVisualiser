import type {
  AlgorithmEngine,
  AlgorithmInput,
  Highlight,
  Jump,
  ListSnapshot,
} from '../core/types';
import { createRecorder } from './recorder';
import { asArrayInput } from './sorting';

const GAP = 84;

interface ListNodeData {
  id: string;
  value: number;
}

function mark(id: string, role: Highlight['role'] = 'active'): Highlight {
  return { target: 'node', id, role };
}

function listSnapshot(
  nodes: ListNodeData[],
  next: Record<string, string | null>,
  head: string | null,
  jump?: Jump,
  caption?: string,
): ListSnapshot {
  return {
    kind: 'list',
    nodes: nodes.map((node, index) => ({ ...node, x: index * GAP, y: 0 })),
    next: { ...next },
    head,
    jump,
    caption,
  };
}

function valueOf(nodes: ListNodeData[], id: string | null): string {
  if (!id) return 'null';
  return String(nodes.find((node) => node.id === id)?.value ?? id);
}

function validateListInput(input: AlgorithmInput): string | null {
  const values = asArrayInput(input).values;
  if (values.length === 0) return 'Add at least one value to build the list.';
  if (values.length > 10) return 'Keep the list at 10 nodes or fewer.';
  if (values.some((value) => !Number.isFinite(value))) return 'Every entry must be a finite number.';
  return null;
}

export const listInsert: AlgorithmEngine = {
  meta: {
    id: 'list-insert',
    name: 'Insert at Tail',
    category: 'Linked Lists',
    summary:
      'Walks the next pointers to the last node, then links a new node after it. The head only changes when the list is empty.',
    time: 'O(n)',
    space: 'O(n)',
    inputKind: 'array',
    pseudocode: [
      'new = Node(value)',
      'if head is null: head = new; return',
      'node = head',
      'while node.next is not null:',
      '    node = node.next',
      'node.next = new',
    ],
  },
  validate: validateListInput,
  run(input) {
    const values = asArrayInput(input).values;
    const nodes: ListNodeData[] = [];
    const next: Record<string, string | null> = {};
    let head: string | null = null;
    let jump: Jump | undefined;
    const rec = createRecorder(() => listSnapshot(nodes, next, head, jump));

    rec.add('visit', 0, `Insert ${values.length} value${values.length === 1 ? '' : 's'} into an empty list.`);

    for (const value of values) {
      const created: ListNodeData = { id: `l${nodes.length + 1}`, value };
      if (!head) {
        head = created.id;
        next[created.id] = null;
        nodes.push(created);
        jump = undefined;
        rec.count('writes');
        rec.add('set', 1, `${value} becomes the head, since the list was empty.`, [mark(created.id, 'active')]);
        continue;
      }

      let current = head;
      while (next[current]) {
        const following = next[current] as string;
        jump = { from: current, to: following };
        rec.add(
          'visit',
          4,
          `Follow the next pointer from ${valueOf(nodes, current)} to ${valueOf(nodes, following)}.`,
          [mark(following, 'compare')],
        );
        current = following;
      }

      nodes.push(created);
      next[created.id] = null;
      next[current] = created.id;
      jump = { from: current, to: created.id };
      rec.count('writes');
      rec.add('set', 5, `Link ${value} after ${valueOf(nodes, current)}.`, [
        mark(current, 'compare'),
        mark(created.id, 'active'),
      ]);
    }

    jump = undefined;
    rec.add('done', 5, `List holds ${nodes.length} node${nodes.length === 1 ? '' : 's'}, head is ${valueOf(nodes, head)}.`);
    return rec.steps;
  },
};

export const listReverse: AlgorithmEngine = {
  meta: {
    id: 'list-reverse',
    name: 'Reverse the List',
    category: 'Linked Lists',
    summary:
      'Walks the list once with two pointers, turning every next pointer around and keeping the following node safe before the link flips.',
    time: 'O(n)',
    space: 'O(1)',
    inputKind: 'array',
    pseudocode: [
      'prev = null',
      'current = head',
      'while current is not null:',
      '    following = current.next',
      '    current.next = prev',
      '    prev = current',
      '    current = following',
      'head = prev',
    ],
  },
  validate: validateListInput,
  run(input) {
    const values = asArrayInput(input).values;
    const nodes: ListNodeData[] = values.map((value, index) => ({ id: `l${index + 1}`, value }));
    const next: Record<string, string | null> = {};
    nodes.forEach((node, index) => {
      next[node.id] = index + 1 < nodes.length ? nodes[index + 1].id : null;
    });
    let head = nodes[0]?.id ?? '';
    let jump: Jump | undefined;
    const rec = createRecorder(() => listSnapshot(nodes, next, head, jump, 'Arrows show the next pointer of every node.'));

    if (head === '') {
      rec.add('visit', 0, 'The list is empty, so there is nothing to reverse.');
      return rec.steps;
    }

    rec.add('visit', 0, `Reverse a list of ${nodes.length} node${nodes.length === 1 ? '' : 's'} without making a new one.`, [
      mark(head, 'active'),
    ]);

    let prev: string | null = null;
    let current: string | null = head;
    while (current !== null) {
      const node: string = current;
      const following: string | null = next[node];
      jump = following ? { from: node, to: following } : undefined;
      rec.add('visit', 3, `${valueOf(nodes, node)} currently points at ${valueOf(nodes, following)}.`, [
        mark(node, 'active'),
        ...(prev ? [mark(prev, 'done')] : []),
      ]);

      next[node] = prev;
      rec.count('writes');
      rec.add('set', 4, `${valueOf(nodes, node)} now points at ${valueOf(nodes, prev)}.`, [
        mark(node, 'active'),
        ...(prev ? [mark(prev, 'done')] : []),
      ]);

      prev = node;
      if (following === null) break;
      current = following;
    }

    head = nodes[nodes.length - 1].id;
    jump = undefined;
    rec.add('done', 7, `Reversed. The new head is ${valueOf(nodes, head)}, so values come out backwards.`, [
      mark(head, 'active'),
    ]);
    return rec.steps;
  },
};
