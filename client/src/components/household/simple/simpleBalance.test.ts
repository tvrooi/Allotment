import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCurrencyStore } from '../../../store/currencyStore';
import { usePreferencesStore } from '../../../store/preferencesStore';
import { SIMPLE_FORBIDDEN_WORDS, simpleBalanceText } from './simpleBalance';

// The simple screen's headline, in plain words (no budgeting terms)

const originalCurrency = useCurrencyStore.getState().budgetCurrency;
const originalPrefs = {
  amountFormat: usePreferencesStore.getState().amountFormat,
  symbolPosition: usePreferencesStore.getState().symbolPosition,
  currencySymbol: usePreferencesStore.getState().currencySymbol,
  currencyStyles: usePreferencesStore.getState().currencyStyles,
};

beforeEach(() => {
  useCurrencyStore.getState().setBudgetCurrency('AUD');
  usePreferencesStore.setState({
    amountFormat: 'dot',
    symbolPosition: 'auto',
    currencySymbol: '$',
    currencyStyles: {},
  });
});

afterEach(() => {
  useCurrencyStore.getState().setBudgetCurrency(originalCurrency);
  usePreferencesStore.setState(originalPrefs);
});

const me = (balance: number) => ({ isMe: true, isPartner: false, name: 'Edward', balance });
const tristan = (balance: number) => ({ isMe: false, isPartner: true, name: 'Tristan', balance });

describe('simpleBalanceText', () => {
  it('says what you owe', () => {
    expect(simpleBalanceText([me(-4210), tristan(4210)], 'AUD')).toEqual({
      headline: 'You owe Tristan',
      amount: '$42.10',
      tone: 'owe',
    });
  });

  it('says what you are owed', () => {
    expect(simpleBalanceText([me(4210), tristan(-4210)], 'AUD')).toEqual({
      headline: 'Tristan owes you',
      amount: '$42.10',
      tone: 'owed',
    });
  });

  it('says all square', () => {
    expect(simpleBalanceText([me(0), tristan(0)], 'AUD')).toEqual({
      headline: 'All square',
      amount: null,
      tone: 'square',
    });
  });

  it("never brings a housemate's debt into your headline", () => {
    const sam = { isMe: false, isPartner: false, name: 'Sam', balance: -3000 };
    expect(simpleBalanceText([me(0), tristan(3000), sam], 'AUD').headline).toBe('All square');
  });

  it('uses none of the budgeting words', () => {
    for (const b of [-4210, 0, 4210]) {
      const text = JSON.stringify(simpleBalanceText([me(b), tristan(-b)], 'AUD')).toLowerCase();
      for (const word of SIMPLE_FORBIDDEN_WORDS) expect(text).not.toContain(word);
    }
    expect(SIMPLE_FORBIDDEN_WORDS).toEqual([
      'envelope',
      'account',
      'category',
      'register',
      'reconcile',
      'pool',
    ]);
  });
});
