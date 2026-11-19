import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

type EffectEntry = {
  deps: readonly unknown[] | undefined;
  cleanup?: (() => void) | void;
};

// Lightweight React hook runner used only while mountNumberField is active; all renderToStaticMarkup
// tests run against unmodified React hooks.
const hooks = vi.hoisted(() => {
  const state = {
    active: false,
    rendering: false,
    renderChanged: false,
    postEffectDirty: false,
    cursor: 0,
    slots: [] as unknown[],
    effects: new Map<number, EffectEntry>(),
    pendingEffects: [] as Array<{ index: number; fn: () => void | (() => void); deps?: readonly unknown[] }>,
    report: null as ((field: string, valid: boolean) => void) | null,
  };
  return state;
});

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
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
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!hooks.active) return actual.useEffect(fn, deps);
      const index = hooks.cursor++;
      hooks.pendingEffects.push({ index, fn, deps });
    },
    useId() {
      if (!hooks.active) return actual.useId();
      const index = hooks.cursor++;
      if (!(index in hooks.slots)) hooks.slots[index] = `:h${index}:`;
      return hooks.slots[index] as string;
    },
    useContext<T>(ctx: Parameters<typeof actual.useContext<T>>[0]) {
      if (!hooks.active) return actual.useContext(ctx);
      return hooks.report as T;
    },
  };
});

import { NumberField } from './NumberField';

afterEach(() => {
  hooks.active = false;
  hooks.slots = [];
  hooks.effects.clear();
  hooks.pendingEffects = [];
  hooks.report = null;
});

function depsChanged(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined) {
  if (!prev || !next || prev.length !== next.length) return true;
  return next.some((v, i) => !Object.is(v, prev[i]));
}

function findInputElement(node: ReactNode): ReactElement<{
  value: string;
  onChange: (e: { target: { value: string } }) => void;
}> {
  if (Array.isArray(node)) {
    for (const child of node) {
      try {
        return findInputElement(child);
      } catch {
        // continue
      }
    }
  }
  if (isValidElement(node)) {
    const props = node.props as { value?: unknown; onChange?: unknown; children?: ReactNode };
    if (typeof props.value === 'string' && typeof props.onChange === 'function') {
      return node as ReactElement<{
        value: string;
        onChange: (e: { target: { value: string } }) => void;
      }>;
    }
    if (props.children !== undefined) return findInputElement(props.children);
  }
  throw new Error('Input element not found');
}

function mountNumberField(initialProps: Props) {
  hooks.slots = [];
  hooks.effects.clear();
  hooks.pendingEffects = [];
  const invalidFields = new Set<string>();
  hooks.report = (field, valid) => {
    if (valid) invalidFields.delete(field);
    else invalidFields.add(field);
  };

  let props = initialProps;
  let tree: ReactElement<{ isInvalid?: boolean; errorMessage?: ReactNode; children?: ReactNode }>;

  const renderOnce = () => {
    hooks.active = true;
    try {
      for (let pass = 0; pass < 10; pass++) {
        hooks.cursor = 0;
        hooks.renderChanged = false;
        hooks.pendingEffects = [];
        hooks.rendering = true;
        tree = NumberField(props) as typeof tree;
        hooks.rendering = false;
        if (!hooks.renderChanged) break;
      }
      const queued = hooks.pendingEffects;
      hooks.pendingEffects = [];
      hooks.postEffectDirty = false;
      for (const eff of queued) {
        const prev = hooks.effects.get(eff.index);
        if (!prev || depsChanged(prev.deps, eff.deps)) {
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
    get field() {
      return tree.props;
    },
    get input() {
      return findInputElement(tree);
    },
    get allValid() {
      return invalidFields.size === 0;
    },
    type(nextText: string) {
      this.input.props.onChange({ target: { value: nextText } });
      renderTree();
    },
    rerender(nextProps: Partial<Props>) {
      props = { ...props, ...nextProps };
      renderTree();
    },
    unmount() {
      for (const entry of hooks.effects.values()) entry.cleanup?.();
      hooks.effects.clear();
    },
  };
}

type Props = Parameters<typeof NumberField>[0];

const render = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(NumberField, {
      label: 'Repeats every (months)',
      value: 12,
      onChange: vi.fn(),
      min: 1,
      max: 60,
      ...overrides,
    }),
  );

const inputTag = (html: string) => html.match(/<input([^>]*)>/)?.[1] ?? '';
const attr = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`, 'i'))?.[1];

describe('NumberField', () => {
  it('renders a numeric text input with label, value and no aria-invalid in bounds', () => {
    const html = render();
    const input = inputTag(html);
    const id = attr(input, 'id');
    expect(id).toBeTruthy();
    expect(attr(input, 'type')).toBe('text');
    expect(attr(input, 'inputmode')).toBe('numeric');
    expect(attr(input, 'value')).toBe('12');
    expect(attr(input, 'aria-invalid')).toBeUndefined();
    expect(html).toMatch(new RegExp(`<label[^>]*for="${id}"[^>]*>Repeats every \\(months\\)`));
  });

  it('uses inputmode="decimal" when allowDecimal is true', () => {
    const html = render({
      label: 'Split percentage',
      value: 33.33,
      min: 0,
      max: 100,
      allowDecimal: true,
    });
    const input = inputTag(html);
    expect(attr(input, 'type')).toBe('text');
    expect(attr(input, 'inputmode')).toBe('decimal');
    expect(attr(input, 'value')).toBe('33.33');
    expect(attr(input, 'aria-invalid')).toBeUndefined();
  });

  it('marks aria-invalid and shows the range message when the value is outside bounds', () => {
    const html = render({ value: 61, min: 1, max: 60 });
    const input = inputTag(html);
    expect(attr(input, 'aria-invalid')).toBe('true');
    expect(attr(input, 'value')).toBe('61');
    expect(html).toContain('Enter a whole number from 1 to 60.');
    const errorId = html.match(
      /id="([^"]*)"[^>]*><span role="alert">Enter a whole number from 1 to 60\.<\/span>/,
    )?.[1];
    expect(errorId).toBeTruthy();
    expect(attr(input, 'aria-describedby')?.split(' ')).toContain(errorId);
  });

  it('uses percentRangeMessage for invalid decimals and supports custom errorMessage', () => {
    const decimalHtml = render({
      label: 'Split percentage',
      value: 101,
      min: 0,
      max: 100,
      allowDecimal: true,
    });
    expect(attr(inputTag(decimalHtml), 'aria-invalid')).toBe('true');
    expect(decimalHtml).toContain('Enter a percentage from 0% to 100%.');

    const customHtml = render({
      label: 'Last year',
      value: 1800,
      min: 1900,
      max: 2300,
      optional: true,
      errorMessage: 'Enter a whole year between 1900 and 2300, or leave this blank.',
    });
    expect(attr(inputTag(customHtml), 'aria-invalid')).toBe('true');
    expect(customHtml).toContain(
      'Enter a whole year between 1900 and 2300, or leave this blank.',
    );
  });

  it('uses wholeNumberMinMessage when max is Infinity', () => {
    const html = render({
      label: 'Custom length number',
      value: 0,
      min: 1,
      max: Infinity,
    });
    expect(attr(inputTag(html), 'aria-invalid')).toBe('true');
    expect(html).toContain('Enter a whole number of 1 or more.');
  });

  it('treats blank null value as valid when optional and invalid when required', () => {
    const optionalHtml = render({ value: null, optional: true });
    const optionalInput = inputTag(optionalHtml);
    expect(attr(optionalInput, 'value')).toBe('');
    expect(attr(optionalInput, 'aria-invalid')).toBeUndefined();
    expect(optionalHtml).not.toContain('Enter a whole number');

    const requiredHtml = render({ value: null, optional: false });
    const requiredInput = inputTag(requiredHtml);
    expect(attr(requiredInput, 'value')).toBe('');
    expect(attr(requiredInput, 'aria-invalid')).toBe('true');
    expect(requiredHtml).toContain('Enter a whole number from 1 to 60.');
  });

  it('renders an aria-hidden suffix adornment with right padding on the input', () => {
    const html = render({
      label: 'Split percentage',
      value: 50,
      min: 0,
      max: 100,
      allowDecimal: true,
      suffix: '%',
    });
    const input = inputTag(html);
    expect(attr(input, 'class')).toContain('pr-8');
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>%<\/span>/);
  });

  it('supports fieldSize="sm", description, isDisabled and custom id', () => {
    const html = render({
      fieldSize: 'sm',
      description: 'Between 1 and 60 months',
      isDisabled: true,
      id: 'cycle-months',
    });
    const input = inputTag(html);
    expect(attr(input, 'class')).toContain('h-8');
    expect(input).toMatch(/ disabled=""/);
    expect(attr(input, 'id')).toBe('cycle-months');
    expect(html).toContain('Between 1 and 60 months');
  });

  it('keeps the typed draft when the caller rounds to basis points, then accepts an external reset (CR-02)', () => {
    let bps = 314; // 3.14%
    const mounted = mountNumberField({
      label: 'Goal growth % a year',
      value: bps / 100,
      onChange: (next) => {
        if (next !== null) {
          bps = Math.round(next * 100);
          mounted.rerender({ value: bps / 100 });
        }
      },
      min: -100,
      max: 50,
      allowDecimal: true,
    });

    // Typing 3.141 rounds back to 314 bps (3.14); draft must remain '3.141'
    mounted.type('3.141');
    expect(bps).toBe(314);
    expect(mounted.input.props.value).toBe('3.141');
    expect(mounted.allValid).toBe(true);

    // Typing 3.146 rounds to 315 bps (3.15); draft must remain '3.146'
    mounted.type('3.146');
    expect(bps).toBe(315);
    expect(mounted.input.props.value).toBe('3.146');
    expect(mounted.allValid).toBe(true);

    // A later external reset (e.g. "Use default") still updates the visible text
    bps = 650;
    mounted.rerender({ value: bps / 100 });
    expect(mounted.input.props.value).toBe('6.5');
    expect(mounted.allValid).toBe(true);
    mounted.unmount();
  });

  it('commits a newly valid retained draft before enabling Save when bounds relax (CR-03)', () => {
    let saved: number | null = 12;
    const mounted = mountNumberField({
      label: 'Rows above the header',
      value: saved,
      onChange: (next) => {
        saved = next;
        mounted.rerender({ value: saved });
      },
      min: 1,
      max: 60,
    });

    mounted.type('61');
    expect(saved).toBe(12);
    expect(mounted.input.props.value).toBe('61');
    expect(mounted.allValid).toBe(false);

    // Relaxing max to 100 makes '61' valid: caller must receive 61 so Save never submits stale 12
    mounted.rerender({ max: 100 });
    expect(saved).toBe(61);
    expect(mounted.input.props.value).toBe('61');
    expect(mounted.allValid).toBe(true);

    // Tightening max to 50 disables Save again without altering saved
    mounted.rerender({ max: 50 });
    expect(saved).toBe(61);
    expect(mounted.allValid).toBe(false);
    mounted.unmount();
  });

  it('announces range errors with role="alert" while keeping aria-describedby linkage (WR-01)', () => {
    const validHtml = render({ value: 12, min: 1, max: 60 });
    expect(validHtml).not.toContain('role="alert"');

    const invalidHtml = render({ value: 61, min: 1, max: 60 });
    const input = inputTag(invalidHtml);
    const describedBy = attr(input, 'aria-describedby')?.split(' ') ?? [];
    const errorSpan = invalidHtml.match(
      /<span[^>]*id="([^"]*)"[^>]*><span role="alert">Enter a whole number from 1 to 60\.<\/span><\/span>/,
    );
    expect(errorSpan).toBeTruthy();
    expect(describedBy).toContain(errorSpan?.[1]);

    // Interactive bound crossing: valid -> out of bounds (alert shown) -> back in bounds (cleared)
    let saved: number | null = 12;
    const mounted = mountNumberField({
      label: 'Repeats every (months)',
      value: saved,
      onChange: (next) => {
        saved = next;
        mounted.rerender({ value: saved });
      },
      min: 1,
      max: 60,
    });
    expect(mounted.field.isInvalid).toBe(false);
    expect(mounted.field.errorMessage).toBeUndefined();

    mounted.type('61');
    expect(mounted.field.isInvalid).toBe(true);
    const alertHtml = renderToStaticMarkup(createElement('div', null, mounted.field.errorMessage));
    expect(alertHtml).toContain('<span role="alert">Enter a whole number from 1 to 60.</span>');

    mounted.type('60');
    expect(mounted.field.isInvalid).toBe(false);
    expect(mounted.field.errorMessage).toBeUndefined();
    mounted.unmount();
  });
});
