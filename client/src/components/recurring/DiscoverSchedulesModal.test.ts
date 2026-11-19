import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import discoverSource from './DiscoverSchedulesModal.tsx?raw';

vi.mock('../ui/Modal', () => ({
  Modal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
    isOpen ? createElement('div', { role: 'dialog' }, children) : null,
}));
vi.mock('../../hooks/useSchedules', () => ({
  useDiscoverSchedules: () => ({
    isLoading: false,
    isFetching: false,
    data: {
      found: [
        {
          id: 'd1',
          payeeName: 'Alpha Stream',
          accountName: 'Checking',
          amount: -1000,
          amountType: 'exact',
          recurrenceType: 'monthly',
          recurrenceRule: { type: 'monthly', interval: 1, anchorDay: 5 },
          exactDate: true,
          startDate: '2026-07-05',
          transactionIds: ['t1', 't2', 't3'],
        },
      ],
      nearMisses: [],
    },
  }),
  useCreateDiscoveredSchedules: () => ({ mutate: vi.fn(), isPending: false }),
}));

import DiscoverSchedulesModal from './DiscoverSchedulesModal';

describe('DiscoverSchedulesModal', () => {
  it('captures Shift on pointer down before React Aria Checkbox stops propagation (WR-01)', () => {
    const html = renderToStaticMarkup(
      createElement(DiscoverSchedulesModal, {
        isOpen: true,
        onClose: () => {},
        onAddAnyway: () => {},
      }),
    );
    expect(html).toContain('Track Alpha Stream');
    // React Aria Checkbox calls stopPropagation() on bubble pointerdown, so the row must
    // capture e.shiftKey in onPointerDownCapture (not onPointerDown) and reset shiftRef after use.
    expect(discoverSource).toContain('onPointerDownCapture');
    expect(discoverSource).not.toMatch(/\bonPointerDown=/);
  });
});
