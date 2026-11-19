import {
  createElement,
  createRef,
  isValidElement,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UNREADABLE_AMOUNT, type AmountStyle } from '../../utils/currency';

type EffectEntry = {
  deps: readonly unknown[] | undefined;
  cleanup?: (() => void) | void;
};

type CallbackEntry = {
  deps: readonly unknown[] | undefined;
  fn: unknown;
};

const hooks = vi.hoisted(() => ({
  active: false,
  rendering: false,
  renderChanged: false,
  postEffectDirty: false,
  cursor: 0,
  slots: [] as unknown[],
  callbacks: new Map<number, CallbackEntry>(),
  effects: new Map<number, EffectEntry>(),
  pendingEffects: [] as Array<{
    index: number;
    fn: () => void | (() => void);
    deps?: readonly unknown[];
  }>,
  report: null as ((field: string, valid: boolean) => void) | null,
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const depsChanged = (
    prev: readonly unknown[] | undefined,
    next: readonly unknown[] | undefined,
  ) => {
    if (!prev || !next || prev.length !== next.length) return true;
    return next.some((v, i) => !Object.is(v, prev[i]));
  };
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!hooks.active) return actual.useState(initial);
      const index = hooks.cursor++;
      if (!(index in hooks.slots)) {
        hooks.slots[index] = typeof initial === 'function' ? (initial as () => T)() : initial;
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = hooks.slots[index] as T;
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        if (!Object.is(prev, resolved)) {
          hooks.slots[index] = resolved;
          if (hooks.rendering) hooks.renderChanged = true;
          else hooks.postEffectDirty = true;
        }
      };
      return [hooks.slots[index] as T, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!hooks.active) return actual.useRef(initial);
      const index = hooks.cursor++;
      if (!(index in hooks.slots)) hooks.slots[index] = { current: initial };
      return hooks.slots[index] as { current: T };
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps: readonly unknown[]) {
      if (!hooks.active) return actual.useCallback(fn, deps);
      const index = hooks.cursor++;
      const prev = hooks.callbacks.get(index);
      if (!prev || depsChanged(prev.deps, deps)) {
        hooks.callbacks.set(index, { deps, fn });
        return fn;
      }
      return prev.fn as T;
    },
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!hooks.active) return actual.useEffect(fn, deps);
      const index = hooks.cursor++;
      hooks.pendingEffects.push({ index, fn, deps });
    },
    useId() {
      if (!hooks.active) return actual.useId();
      const index = hooks.cursor++;
      if (!(index in hooks.slots)) hooks.slots[index] = `:c${index}:`;
      return hooks.slots[index] as string;
    },
    useContext<T>(ctx: Parameters<typeof actual.useContext<T>>[0]) {
      if (!hooks.active) return actual.useContext(ctx);
      return hooks.report as T;
    },
    useSyncExternalStore<T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T,
    ) {
      if (!hooks.active) return actual.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
      return getSnapshot();
    },
    useDebugValue(value: unknown, format?: (v: unknown) => unknown) {
      if (!hooks.active) return actual.useDebugValue(value, format);
    },
  };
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
  hooks.active = false;
  hooks.slots = [];
  hooks.callbacks.clear();
  hooks.effects.clear();
  hooks.pendingEffects = [];
  hooks.report = null;
});

type InputElProps = {
  ref?: (node: HTMLInputElement | null) => void | (() => void);
  value: string;
  readOnly?: boolean;
  'aria-invalid'?: boolean;
  onFocus: (e: { currentTarget: HTMLInputElement }) => void;
  onBlur: (e: { currentTarget: HTMLInputElement }) => void;
  onChange: (e: { target: HTMLInputElement }) => void;
};

function findInput(node: ReactNode): ReactElement<InputElProps> {
  if (Array.isArray(node)) {
    for (const child of node) {
      try {
        return findInput(child);
      } catch {
        // continue
      }
    }
  }
  if (isValidElement(node)) {
    if (node.type === 'input') return node as ReactElement<InputElProps>;
    const children = (node.props as { children?: ReactNode }).children;
    if (children !== undefined) return findInput(children);
  }
  throw new Error('input element not found');
}

function depsDiffer(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined) {
  if (!prev || !next || prev.length !== next.length) return true;
  return next.some((v, i) => !Object.is(v, prev[i]));
}

function mountCurrencyInput(
  initialProps: Props,
  forwardedRef: ForwardedRef<HTMLInputElement> = null,
) {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  hooks.slots = [];
  hooks.callbacks.clear();
  hooks.effects.clear();
  hooks.pendingEffects = [];
  const invalidFields = new Set<string>();
  hooks.report = (field, valid) => {
    if (valid) invalidFields.delete(field);
    else invalidFields.add(field);
  };

  let customValidity = '';
  const fakeDomInput = {
    value: '',
    select: vi.fn(),
    focus: vi.fn(),
    setCustomValidity: vi.fn((msg: string) => {
      customValidity = msg;
    }),
  } as unknown as HTMLInputElement;

  let props = initialProps;
  let ref = forwardedRef;
  let tree: ReactNode;
  let attachedRefFn: InputElProps['ref'];
  let refCleanup: (() => void) | undefined;

  const renderFn = (
    CurrencyInput as unknown as {
      render: (p: Props, r: ForwardedRef<HTMLInputElement>) => ReactNode;
    }
  ).render;

  const detachRef = () => {
    if (refCleanup) {
      const fn = refCleanup;
      refCleanup = undefined;
      fn();
    } else if (attachedRefFn) {
      attachedRefFn(null);
    }
    attachedRefFn = undefined;
  };

  const syncRef = (nextRefFn: InputElProps['ref']) => {
    if (nextRefFn === attachedRefFn) return;
    detachRef();
    attachedRefFn = nextRefFn;
    if (attachedRefFn) {
      const ret = attachedRefFn(fakeDomInput);
      if (typeof ret === 'function') refCleanup = ret;
    }
  };

  const renderOnce = () => {
    hooks.active = true;
    try {
      for (let pass = 0; pass < 10; pass++) {
        hooks.cursor = 0;
        hooks.renderChanged = false;
        hooks.pendingEffects = [];
        hooks.rendering = true;
        tree = renderFn(props, ref);
        hooks.rendering = false;
        if (!hooks.renderChanged) break;
      }
      const el = findInput(tree);
      fakeDomInput.value = el.props.value;
      syncRef(el.props.ref);
      const queued = hooks.pendingEffects;
      hooks.pendingEffects = [];
      hooks.postEffectDirty = false;
      for (const eff of queued) {
        const prev = hooks.effects.get(eff.index);
        if (!prev || depsDiffer(prev.deps, eff.deps)) {
          prev?.cleanup?.();
          hooks.effects.set(eff.index, { deps: eff.deps, cleanup: eff.fn() });
        }
      }
    } finally {
      hooks.active = false;
    }
  };

  const renderTree = () => {
    renderOnce();
    for (let i = 0; i < 5 && hooks.postEffectDirty; i++) renderOnce();
  };

  renderTree();

  return {
    dom: fakeDomInput,
    get input() {
      return findInput(tree);
    },
    get allValid() {
      return invalidFields.size === 0;
    },
    get customValidity() {
      return customValidity;
    },
    focus() {
      this.input.props.onFocus({ currentTarget: fakeDomInput });
      renderTree();
    },
    type(text: string) {
      fakeDomInput.value = text;
      this.input.props.onChange({ target: fakeDomInput });
      renderTree();
    },
    blur() {
      this.input.props.onBlur({ currentTarget: fakeDomInput });
      renderTree();
    },
    rerender(nextProps: Partial<Props>, nextRef: ForwardedRef<HTMLInputElement> = ref) {
      props = { ...props, ...nextProps };
      ref = nextRef;
      renderTree();
    },
    unmount() {
      detachRef();
      for (const entry of hooks.effects.values()) entry.cleanup?.();
      hooks.effects.clear();
    },
  };
}

type Props = Parameters<typeof CurrencyInput>[0];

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
