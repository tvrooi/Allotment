import { describe, expect, it } from 'vitest';
import { splitLabel } from './splitLabel';

const two = [
  { id: 'a', name: 'Tristan' },
  { id: 'b', name: 'Edward' },
];

describe('splitLabel', () => {
  it('calls an equal split between two people 50/50', () => {
    expect(splitLabel(null, two)).toBe('50/50');
    expect(splitLabel({ mode: 'equal', shares: [] }, two)).toBe('50/50');
  });

  it('says equally between everyone for more than two', () => {
    expect(splitLabel(null, [...two, { id: 'c', name: 'Juno' }])).toBe('equally between all 3');
  });

  it('describes an unequal split in words', () => {
    const split = {
      mode: 'percentage' as const,
      shares: [
        { personId: 'a', value: 6000 },
        { personId: 'b', value: 4000 },
      ],
    };
    expect(splitLabel(split, two)).toBe('Tristan 60%, Edward 40%');
  });

  it('calls an even two-person percentage or weight split 50/50', () => {
    const even = (mode: 'percentage' | 'weight', v: number) => ({
      mode,
      shares: [
        { personId: 'a', value: v },
        { personId: 'b', value: v },
      ],
    });
    expect(splitLabel(even('percentage', 5000), two)).toBe('50/50');
    expect(splitLabel(even('weight', 1), two)).toBe('50/50');
    expect(
      splitLabel(
        {
          mode: 'exact',
          shares: [
            { personId: 'a', value: 500 },
            { personId: 'b', value: 500 },
          ],
        },
        two,
      ),
    ).not.toBe('50/50');
  });
});
