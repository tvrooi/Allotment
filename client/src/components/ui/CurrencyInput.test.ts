import { createElement, createRef, type ForwardedRef, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNREADABLE_AMOUNT, type AmountStyle } from '../../utils/currency';
import {
  findElement,
  mountComponent,
  resetHookHarness,
  type RefCallback,
} from './hookTestHarness';

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const { patchReactHooks } = await import('./hookTestHarness');
  return patchReactHooks(actual);
});

const AU_STYLE = vi.hoisted(
  (): AmountStyle => ({
    format: 'dot',
    position: 'before',
    symbol: '$',
    minor: 2,
  }),
);

vi.mock('../../utils/currency', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/currency')>();
  return {
    ...actual,
    useAmountStyle: () => AU_STYLE,
  };
});

import { CurrencyInput, readMoneyText } from './CurrencyInput';

afterEach(() => {
  vi.unstubAllGlobals();
  resetHookHarness();
});

type Props = Parameters<typeof CurrencyInput>[0];

type InputElProps = {
  ref?: RefCallback;
  value: string;
  readOnly?: boolean;
  'aria-invalid'?: boolean;
  onFocus: (e: { currentTarget: HTMLInputElement }) => void;
  onBlur: (e: { currentTarget: HTMLInputElement }) => void;
  onChange: (e: { target: HTMLInputElement }) => void;
};

const findInput = (tree: ReactNode) =>
  findElement<InputElProps>(tree, (el) => el.type === 'input');

function mountCurrencyInput(
  initialProps: Props,
  forwardedRef: ForwardedRef<HTMLInputElement> = null,
) {
  vi.stubGlobal('requestAnimationFrame', () => 0);

  let customValidity = '';
  const fakeDomInput = {
    value: '',
    select: vi.fn(),
    focus: vi.fn(),
    setCustomValidity: vi.fn((msg: string) => {
      customValidity = msg;
    }),
  } as unknown as HTMLInputElement;

  const renderFn = (
    CurrencyInput as unknown as {
      render: (p: Props, r: ForwardedRef<HTMLInputElement>) => ReactNode;
    }
  ).render;

  const mounted = mountComponent<Props>(renderFn, initialProps, {
    ref: forwardedRef,
    domNode: fakeDomInput,
    getRefFromTree: (tree) => findInput(tree).props.ref,
    syncDomValue: (tree, dom) => {
      dom.value = findInput(tree).props.value;
    },
  });

  return {
    dom: fakeDomInput,
    get input() {
      return findInput(mounted.tree);
    },
    get allValid() {
      return mounted.allValid;
    },
    get customValidity() {
      return customValidity;
    },
    focus() {
      mounted.act(() => this.input.props.onFocus({ currentTarget: fakeDomInput }));
    },
    type(text: string) {
      mounted.act(() => {
        fakeDomInput.value = text;
        this.input.props.onChange({ target: fakeDomInput });
      });
    },
    blur() {
      mounted.act(() => this.input.props.onBlur({ currentTarget: fakeDomInput }));
    },
    rerender(nextProps: Partial<Props>, nextRef?: ForwardedRef<HTMLInputElement>) {
      mounted.rerender(nextProps, nextRef);
    },
    unmount() {
      mounted.unmount();
    },
  };
}

const render = (props: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(CurrencyInput, {
      value: 0,
      onChange: () => {},
      'aria-label': 'Amount',
      ...props,
    }),
  );
const input = (html: string) => html.match(/<input([^>]*)>/)?.[1] ?? '';
const classes = (html: string) => (input(html).match(/class="([^"]*)"/)?.[1] ?? '').split(' ');

describe('CurrencyInput', () => {
  it('draws its placeholder in the tertiary text colour, which meets 4.5:1 (WAVG-02)', () => {
    const cls = classes(render());
    expect(cls).toContain('placeholder:text-text-tertiary');
    expect(cls.join(' ')).not.toMatch(/placeholder(-|:text-)text-disabled/);
  });

  it('stays a text field with the decimal keyboard, so a decimal comma can be typed', () => {
    const tag = input(render());
    expect(tag).toMatch(/ type="text"/);
    expect(tag).toMatch(/ inputMode="decimal"/i);
  });

  it('uses shared fieldHeights so phones get a 44 px target at md and sm sizes', () => {
    const mdCls = classes(render());
    expect(mdCls).toEqual(expect.arrayContaining(['h-10', 'max-md:min-h-11']));
    expect(mdCls).not.toContain('py-2');

    const smCls = classes(render({ fieldSize: 'sm' }));
    expect(smCls).toEqual(expect.arrayContaining(['h-8', 'max-md:min-h-11']));
    expect(smCls).not.toContain('h-10');
  });

  it('forwards a ref to its input as a forwardRef component', () => {
    expect((CurrencyInput as unknown as { $$typeof?: symbol }).$$typeof).toBe(
      Symbol.for('react.forward_ref'),
    );
    const ref = createRef<HTMLInputElement>();
    expect(() =>
      renderToStaticMarkup(
        createElement(CurrencyInput, {
          ref,
          value: 0,
          onChange: () => {},
          'aria-label': 'Amount',
        }),
      ),
    ).not.toThrow();
  });

  it('passes through readOnly, aria-busy, aria-describedby, title and opt-in handlers', () => {
    const tag = input(
      render({
        readOnly: true,
        autoFocus: true,
        'aria-busy': true,
        'aria-describedby': 'planned-save-error',
        title: 'Enter an amount',
        expression: true,
        commitOnBlur: false,
        onTextChange: () => {},
        onKeyDown: () => {},
      }),
    );
    expect(tag).toMatch(/ readonly=""/i);
    expect(tag).toMatch(/ aria-busy="true"/);
    expect(tag).toMatch(/ aria-describedby="planned-save-error"/);
    expect(tag).toMatch(/ title="Enter an amount"/);
  });

  it('keeps explicit-commit drafts and validity across blur and refocus (CR-01)', () => {
    const onChange = vi.fn();
    const onTextChange = vi.fn();
    const onBlur = vi.fn();
    const mounted = mountCurrencyInput({
      value: 1200,
      onChange,
      onTextChange,
      onBlur,
      expression: true,
      commitOnBlur: false,
      'aria-label': 'Assigned to Groceries',
    });

    // Valid sum: stays visible across a blur that keeps the editor mounted (e.g. tab switch)
    mounted.focus();
    mounted.type('100+50');
    expect(onTextChange).toHaveBeenLastCalledWith(15000);
    expect(mounted.allValid).toBe(true);

    mounted.blur();
    expect(onChange).not.toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(mounted.input.props.value).toBe('100+50');
    expect(mounted.input.props['aria-invalid']).toBeUndefined();
    expect(mounted.allValid).toBe(true);

    mounted.focus();
    expect(mounted.input.props.value).toBe('100+50');

    // Invalid draft: stays visible AND invalid across blur/refocus, never silently hidden
    mounted.type('abc');
    expect(onTextChange).toHaveBeenLastCalledWith(null);
    expect(mounted.allValid).toBe(false);
    expect(mounted.customValidity).toBe(UNREADABLE_AMOUNT);

    mounted.blur();
    expect(mounted.input.props.value).toBe('abc');
    expect(mounted.input.props['aria-invalid']).toBe(true);
    expect(mounted.allValid).toBe(false);
    expect(mounted.customValidity).toBe(UNREADABLE_AMOUNT);

    mounted.focus();
    expect(mounted.input.props.value).toBe('abc');
    expect(mounted.input.props['aria-invalid']).toBe(true);
    expect(mounted.allValid).toBe(false);

    // Click-away cancel unmounts the editor and clears its invalidity from AmountFields
    mounted.unmount();
    expect(mounted.allValid).toBe(true);
  });

  it('resets valid and invalid explicit-commit drafts when value changes while focused (R2-CR-01)', () => {
    const mounted = mountCurrencyInput({
      value: 1200,
      onChange: vi.fn(),
      expression: true,
      commitOnBlur: false,
      'aria-label': 'Assigned to Groceries',
    });

    // Valid draft reset while focused
    mounted.focus();
    mounted.type('100+50');
    expect(mounted.input.props.value).toBe('100+50');

    mounted.rerender({ value: 2000 });
    expect(mounted.input.props.value).toBe('20.00');
    mounted.blur();
    expect(mounted.input.props.value).toBe('$20');
    expect(mounted.input.props['aria-invalid']).toBeUndefined();
    expect(mounted.allValid).toBe(true);

    // Invalid draft reset while focused must clear both text and invalidity together
    mounted.focus();
    expect(mounted.input.props.value).toBe('20.00');
    mounted.type('abc');
    expect(mounted.allValid).toBe(false);
    expect(mounted.customValidity).toBe(UNREADABLE_AMOUNT);

    mounted.rerender({ value: 3500 });
    expect(mounted.input.props.value).toBe('35.00');
    expect(mounted.input.props['aria-invalid']).toBeUndefined();
    expect(mounted.allValid).toBe(true);
    expect(mounted.customValidity).toBe('');

    mounted.blur();
    expect(mounted.input.props.value).toBe('$35');
    expect(mounted.input.props['aria-invalid']).toBeUndefined();
    expect(mounted.allValid).toBe(true);
    mounted.unmount();
  });

  it('does not commit on blur when readOnly, while still delivering onBlur (CR-04)', () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const mounted = mountCurrencyInput({
      value: -1250,
      onChange,
      onBlur,
      readOnly: true,
      'aria-label': 'Opening balance',
    });

    mounted.focus();
    mounted.blur();
    expect(onChange).not.toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(mounted.input.props.value).toBe('-$12.50');
    mounted.unmount();
  });

  it('preserves React 19 callback ref cleanup, null-detach callbacks and object refs (WR-02)', () => {
    // 1. Callback ref returning a cleanup function: cleanup runs on unmount, ref is not called with null
    const cleanup = vi.fn();
    const callsWithCleanup: Array<HTMLInputElement | null> = [];
    const mountedWithCleanup = mountCurrencyInput(
      { value: 0, onChange: () => {}, 'aria-label': 'Amount' },
      (node) => {
        callsWithCleanup.push(node);
        return cleanup;
      },
    );
    expect(callsWithCleanup).toEqual([mountedWithCleanup.dom]);
    expect(cleanup).not.toHaveBeenCalled();

    mountedWithCleanup.unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(callsWithCleanup).toEqual([mountedWithCleanup.dom]);

    // 2. Classic callback ref without cleanup: receives node on mount and null on unmount
    const callsClassic: Array<HTMLInputElement | null> = [];
    const mountedClassic = mountCurrencyInput(
      { value: 0, onChange: () => {}, 'aria-label': 'Amount' },
      (node) => {
        callsClassic.push(node);
      },
    );
    expect(callsClassic).toEqual([mountedClassic.dom]);
    mountedClassic.unmount();
    expect(callsClassic).toEqual([mountedClassic.dom, null]);

    // 3. Object ref: receives node on mount and null on unmount
    const objRef = createRef<HTMLInputElement>();
    const mountedObj = mountCurrencyInput(
      { value: 0, onChange: () => {}, 'aria-label': 'Amount' },
      objRef,
    );
    expect(objRef.current).toBe(mountedObj.dom);
    mountedObj.unmount();
    expect(objRef.current).toBeNull();
  });
});

describe('readMoneyText', () => {
  it('reads sums with expression on and keeps plain amounts working', () => {
    expect(readMoneyText('100+50', AU_STYLE, true)).toBe(15000);
    expect(readMoneyText('12.50', AU_STYLE, true)).toBe(1250);
    expect(readMoneyText('150*2', AU_STYLE, true)).toBe(30000);
    expect(readMoneyText('abc', AU_STYLE, true)).toBeNull();
    expect(readMoneyText('10/0', AU_STYLE, true)).toBeNull();
  });

  it('refuses sums when expression is off or omitted, matching today', () => {
    expect(readMoneyText('100+50', AU_STYLE, false)).toBeNull();
    expect(readMoneyText('100+50', AU_STYLE)).toBeNull();
    expect(readMoneyText('12.50', AU_STYLE, false)).toBe(1250);
    expect(readMoneyText('', AU_STYLE, false)).toBe(0);
  });
});
