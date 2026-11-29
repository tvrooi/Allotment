import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCurrencyStore } from '../../../store/currencyStore';
import { SIMPLE_FORBIDDEN_WORDS } from './simpleBalance';
import { SimpleExpenseSheet } from './SimpleExpenseSheet';

vi.mock('../../../api/base', () => ({ API_BASE: '/api' }));
vi.mock('../../../api/households', () => ({
  recordSettleUp: vi.fn(),
  recordSharedExpense: vi.fn(),
  shareTransactions: vi.fn(),
}));
vi.mock('../../ui/Modal', () => ({
  Modal: ({ isOpen, title, children }: { isOpen: boolean; title: string; children: ReactNode }) =>
    isOpen
      ? createElement('div', { role: 'dialog', 'aria-label': title }, [
          createElement('h2', { key: 't' }, title),
          children,
        ])
      : null,
}));

const TWO = [
  { id: 'partner', name: 'Tristan', isSelf: false },
  { id: 'me', name: 'Alex', isSelf: true },
];
const THREE = [...TWO, { id: 'third', name: 'Juno', isSelf: false }];

function renderSheet(props: Partial<Parameters<typeof SimpleExpenseSheet>[0]> = {}) {
  const qc = new QueryClient();
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(SimpleExpenseSheet, {
        isOpen: true,
        onClose: () => {},
        groupId: 'g1',
        currency: 'AUD',
        people: TWO,
        defaultSplit: null,
        ...props,
      }),
    ),
  );
}

beforeEach(() => {
  useCurrencyStore.getState().setBudgetCurrency('AUD');
});
afterEach(() => {
  useCurrencyStore.getState().setBudgetCurrency(null);
});

describe('SimpleExpenseSheet', () => {
  it('renders Add expense with Paid by and For segmented controls and live summary for two people', () => {
    const html = renderSheet();
    expect(html).toContain('aria-label="Add expense"');
    expect(html).toContain('role="group" aria-label="Paid by"');
    expect(html).toContain('role="group" aria-label="For"');
    // You comes before Tristan even when partner is first in people
    expect(html.indexOf('>You<')).toBeLessThan(html.indexOf('>Tristan<'));
    expect(html).toContain('Just me');
    expect(html).toContain('Just Tristan');
    expect(html).toContain('Other…');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Split 50/50');
    for (const word of SIMPLE_FORBIDDEN_WORDS) expect(html.toLowerCase()).not.toContain(word);
  });

  it('hides the For row and keeps Paid by as a Select for more than two people', () => {
    const html = renderSheet({ people: THREE });
    expect(html).toContain('aria-label="Add expense"');
    expect(html).not.toContain('role="group" aria-label="For"');
    expect(html).not.toContain('role="group" aria-label="Paid by"');
    expect(html).toContain('<select');
    expect(html).toContain('Change split');
  });

  it('keeps Share this payment title for a pile payment', () => {
    const html = renderSheet({
      payment: { transactionId: 't1', amount: 4000, date: '2026-11-29', description: 'Coffee' },
    });
    expect(html).toContain('aria-label="Share this payment"');
    expect(html).not.toContain('role="group" aria-label="For"');
  });
});
