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

import { SplitEditor, TagInput } from './RuleEditorModal';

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

describe('TagInput field wrapper and chips (WR-05)', () => {
  it('wraps chips (old chip classes) and a borderless Input inside a field-styled focus-within container', () => {
    const mounted = mountComponent(
      (props: { value: string[] }) => TagInput({ value: props.value, onChange: vi.fn() }),
      { value: ['Aldi'] },
    );
    const wrapper = mounted.tree as ReactElement<{
      className: string;
      children: [ReactElement<{ className: string }>[], ReactElement<{ className: string }>];
    }>;
    expect(wrapper.props.className).toContain('border-border');
    expect(wrapper.props.className).toContain('focus-within:ring-brand-600');

    const chip = wrapper.props.children[0][0];
    expect(chip.props.className).toBe(
      'flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-surface-alt text-xs text-text',
    );

    const input = wrapper.props.children[1];
    expect(input.props.className).toContain('border-0');
    expect(input.props.className).toContain('bg-transparent');
  });
});
