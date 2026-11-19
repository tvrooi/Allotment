import { isValidElement, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RuleSplitPart } from '../../types';
import { mountComponent, resetHookHarness } from '../ui/hookTestHarness';

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const { patchReactHooks } = await import('../ui/hookTestHarness');
  return patchReactHooks(actual);
});
vi.mock('../../api/base', () => ({ API_BASE: '/api' }));
vi.mock('../../api/rules', () => ({ testConditions: vi.fn() }));
vi.mock('../../hooks/useConnection', () => ({ useCanSave: () => true }));
vi.mock('./useRuleLookups', () => ({
  useRuleLookups: () => ({
    lookups: { payee: () => undefined, account: () => undefined, category: () => undefined },
    payeeOptions: [],
    accountOptions: [],
    categoryOptions: [],
    tagOptions: [],
    householdOptions: [],
  }),
}));

import { SplitEditor } from './RuleEditorModal';

afterEach(resetHookHarness);

function rowElements(tree: unknown): ReactElement<{ children?: unknown }>[] {
  const root = tree as ReactElement<{ children: unknown[] }>;
  const list = root.props.children[0] as ReactElement<{ children?: unknown }>[];
  return list.filter(isValidElement);
}

function findRemoveButton(row: ReactElement<{ children?: unknown }>): ReactElement<{
  onClick: () => void;
}> {
  const children = row.props.children as ReactElement<{
    'aria-label'?: string;
    onClick: () => void;
  }>[];
  const btn = children.find((c) => isValidElement(c) && c.props['aria-label'] === 'Remove split');
  if (!btn) throw new Error('Remove split button not found');
  return btn;
}

describe('SplitEditor stable row keys (WR-01)', () => {
  it('keeps the remaining split row key when the first split row is removed', () => {
    let parts: RuleSplitPart[] = [
      { kind: 'percent', value: 50, categoryId: null, notes: null },
      { kind: 'percent', value: 50, categoryId: null, notes: null },
    ];
    const mounted = mountComponent(
      (props: { parts: RuleSplitPart[] }) =>
        SplitEditor({
          parts: props.parts,
          onChange: (next) => {
            parts = next;
          },
        }),
      { parts },
    );

    const initialRows = rowElements(mounted.tree);
    expect(initialRows).toHaveLength(2);
    const firstKey = initialRows[0].key;
    const secondKey = initialRows[1].key;
    expect(firstKey).not.toBe(secondKey);

    mounted.act(() => {
      findRemoveButton(initialRows[0]).props.onClick();
    });
    mounted.rerender({ parts });

    const remainingRows = rowElements(mounted.tree);
    expect(remainingRows).toHaveLength(1);
    // Must keep row 1's key rather than reusing row 0's index key (which would keep row 0's stale NumberField draft)
    expect(remainingRows[0].key).toBe(secondKey);
    expect(remainingRows[0].key).not.toBe(firstKey);
  });
});
