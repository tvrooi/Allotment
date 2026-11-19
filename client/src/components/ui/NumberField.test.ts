import { createElement, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findElement, mountComponent, resetHookHarness } from './hookTestHarness';

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const { patchReactHooks } = await import('./hookTestHarness');
  return patchReactHooks(actual);
});

import { NumberField } from './NumberField';

afterEach(() => {
  resetHookHarness();
});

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

type InputElProps = {
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  onBlur?: () => void;
};

type FieldElProps = {
  isInvalid?: boolean;
  errorMessage?: ReactNode;
  children?: ReactNode;
};

function mountNumberField(initialProps: Props) {
  const mounted = mountComponent<Props>((props) => NumberField(props), initialProps);
  return {
    get field() {
      return (mounted.tree as ReactElement<FieldElProps>).props;
    },
    get input() {
      return findElement<InputElProps>(
        mounted.tree,
        (el) => typeof el.props.value === 'string' && typeof el.props.onChange === 'function',
      );
    },
    get allValid() {
      return mounted.allValid;
    },
    type(nextText: string) {
      mounted.act(() => this.input.props.onChange({ target: { value: nextText } }));
    },
    blur() {
      mounted.act(() => this.input.props.onBlur?.());
    },
    rerender(nextProps: Partial<Props>) {
      mounted.rerender(nextProps);
    },
    unmount() {
      mounted.unmount();
    },
  };
}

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
      precision: 2,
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

  it('keeps the typed draft when Math.round half-up disagrees with toFixed (R5-WR-01)', () => {
    let saved: number | null = 0;
    const mounted = mountNumberField({
      label: 'Goal growth % a year',
      value: saved,
      onChange: (next) => {
        if (next !== null) {
          saved = Math.round(next * 100) / 100;
          mounted.rerender({ value: saved });
        }
      },
      min: -100,
      max: 50,
      allowDecimal: true,
      precision: 2,
    });

    // 2.675 rounds to 2.68 via Math.round(next * 100) / 100, whereas toFixed(2) gives '2.67'
    mounted.type('2.675');
    expect(saved).toBe(2.68);
    expect(mounted.input.props.value).toBe('2.675');
    expect(mounted.allValid).toBe(true);

    // 0.015 rounds to 0.02 via Math.round(next * 100) / 100, whereas toFixed(2) gives '0.01'
    mounted.type('0.015');
    expect(saved).toBe(0.02);
    expect(mounted.input.props.value).toBe('0.015');
    expect(mounted.allValid).toBe(true);
    mounted.unmount();
  });

  it('keeps the typed draft across deferred startTransition rounding, then resets on external update or resetKey (R2-CR-02)', () => {
    let bps = 314; // 3.14%
    let deferredBps: number | null = null;
    const mounted = mountNumberField({
      label: 'Goal growth % a year',
      value: bps / 100,
      onChange: (next) => {
        // Parent defers the rounded basis-point update (as in React startTransition):
        // child renders first with the previous prop before the parent commits.
        if (next !== null) deferredBps = Math.round(next * 100);
      },
      min: -100,
      max: 50,
      allowDecimal: true,
      precision: 2,
    });

    mounted.type('3.146');
    expect(deferredBps).toBe(315);
    expect(mounted.input.props.value).toBe('3.146');

    // Deferred parent update now arrives with the rounded 3.15
    bps = deferredBps!;
    mounted.rerender({ value: bps / 100 });
    expect(mounted.input.props.value).toBe('3.146');
    expect(mounted.allValid).toBe(true);

    // Subsequent external reset (no edit in between) updates the visible text
    bps = 650;
    mounted.rerender({ value: bps / 100 });
    expect(mounted.input.props.value).toBe('6.5');

    // Same-value deferred rounding followed by explicit resetKey resets even if value is unchanged
    mounted.type('6.501');
    expect(deferredBps).toBe(650);
    expect(mounted.input.props.value).toBe('6.501');
    mounted.rerender({ value: 6.5, resetKey: 1 });
    expect(mounted.input.props.value).toBe('6.5');

    // Same-value rounding followed by blur + external value change also resets
    mounted.type('6.501');
    expect(mounted.input.props.value).toBe('6.501');
    mounted.blur();
    mounted.rerender({ value: 7 });
    expect(mounted.input.props.value).toBe('7');
    mounted.unmount();
  });

  it('replaces the draft on an external value change after an edit that left value unchanged (R3-CR-01)', () => {
    let saved: number | null = 5;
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

    // '05' parses as 5 (unchanged); an external reset to 7 without blur must replace '05'
    mounted.type('05');
    expect(saved).toBe(5);
    expect(mounted.input.props.value).toBe('05');

    saved = 7;
    mounted.rerender({ value: 7 });
    expect(mounted.input.props.value).toBe('7');
    expect(mounted.allValid).toBe(true);
    expect(mounted.field.isInvalid).toBe(false);
    mounted.unmount();

    // Unfocused bound-relax variant when caller ignores emitted 61 and later sets 20
    const unfocused = mountNumberField({
      label: 'Rows above the header',
      value: 12,
      onChange: vi.fn(),
      min: 1,
      max: 60,
    });
    unfocused.type('61');
    unfocused.blur();
    unfocused.rerender({ max: 100 });
    unfocused.rerender({ value: 20 });
    expect(unfocused.input.props.value).toBe('20');
    unfocused.unmount();
  });

  it('keeps the draft across multiple in-order asynchronous acknowledgements (R3-WR-01)', () => {
    const emitted: Array<number | null> = [];
    const mounted = mountNumberField({
      label: 'Goal growth % a year',
      value: 3,
      onChange: (next) => {
        emitted.push(next);
      },
      min: -100,
      max: 50,
      allowDecimal: true,
      precision: 2,
    });

    mounted.type('3.1');
    mounted.type('3.14');
    mounted.type('3.146');
    expect(emitted).toEqual([3.1, 3.14, 3.146]);

    // Deliver acknowledgements in order (last one rounded to basis points): draft stays '3.146'
    mounted.rerender({ value: 3.1 });
    expect(mounted.input.props.value).toBe('3.146');
    mounted.rerender({ value: 3.14 });
    expect(mounted.input.props.value).toBe('3.146');
    mounted.rerender({ value: 3.15 });
    expect(mounted.input.props.value).toBe('3.146');

    // A later inconsistent external value replaces the draft
    mounted.rerender({ value: 6.5 });
    expect(mounted.input.props.value).toBe('6.5');
    mounted.unmount();
  });

  it('replaces decimal text on external nearby changes when no edit is in flight (R4-CR-01)', () => {
    // Probe 1: no edit at all — external nearby changes 3.14 -> 3.1 and 3.05 -> 3 must resync
    const untouched = mountNumberField({
      label: 'Goal growth % a year',
      value: 3.14,
      onChange: vi.fn(),
      min: -100,
      max: 50,
      allowDecimal: true,
    });
    untouched.rerender({ value: 3.1 });
    expect(untouched.input.props.value).toBe('3.1');
    untouched.rerender({ value: 3.05 });
    expect(untouched.input.props.value).toBe('3.05');
    untouched.rerender({ value: 3 });
    expect(untouched.input.props.value).toBe('3');
    untouched.unmount();

    // Probe 2: typed 3.14, acknowledged synchronously, blurred, then parent resets to 3.1
    let saved: number | null = 0;
    const edited = mountNumberField({
      label: 'Goal growth % a year',
      value: saved,
      onChange: (next) => {
        saved = next;
        edited.rerender({ value: saved });
      },
      min: -100,
      max: 50,
      allowDecimal: true,
      precision: 2,
    });
    edited.type('3.14');
    expect(saved).toBe(3.14);
    expect(edited.input.props.value).toBe('3.14');
    edited.blur();
    saved = 3.1;
    edited.rerender({ value: 3.1 });
    expect(edited.input.props.value).toBe('3.1');
    edited.unmount();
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

  it('disables Save when tightening a bound puts a rounded controlled value out of range (R2-CR-03)', () => {
    let bps = 314;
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
      precision: 2,
    });

    // User types 3.146 -> caller rounds to 315 bps (3.15), draft stays '3.146'
    mounted.type('3.146');
    expect(bps / 100).toBe(3.15);
    expect(mounted.input.props.value).toBe('3.146');
    expect(mounted.allValid).toBe(true);

    // Tightening max to 3.147 leaves draft 3.146 in range, but the controlled value 3.15 exceeds max
    mounted.rerender({ max: 3.147 });
    expect(bps / 100).toBe(3.15);
    expect(mounted.allValid).toBe(false);
    expect(mounted.field.isInvalid).toBe(true);

    // Relaxing max to 3.15 brings the controlled value back into range
    mounted.rerender({ max: 3.15 });
    expect(mounted.allValid).toBe(true);
    expect(mounted.field.isInvalid).toBe(false);
    mounted.unmount();
  });

  it('reports valid with the controlled value while isDisabled, and reconciles once re-enabled (R2-CR-04, R3-WR-02, R4-WR-02)', () => {
    let saved: number | null = 12;
    const onChange = vi.fn((next: number | null) => {
      saved = next;
      mounted.rerender({ value: saved });
    });
    const mounted = mountNumberField({
      label: 'Rows above the header',
      value: saved,
      onChange,
      min: 1,
      max: 60,
    });

    mounted.type('61');
    expect(onChange).not.toHaveBeenCalled();
    expect(saved).toBe(12);
    expect(mounted.allValid).toBe(false);
    expect(mounted.field.isInvalid).toBe(true);
    expect(mounted.field.errorMessage).toBeDefined();

    // While disabled with max still 60, controlled value 12 is in range so error must stay hidden
    mounted.rerender({ isDisabled: true });
    expect(mounted.input.props.value).toBe('12');
    expect(mounted.allValid).toBe(true);
    expect(mounted.field.isInvalid).toBe(false);
    expect(mounted.field.errorMessage).toBeUndefined();

    // Re-enabling while max is still 60 brings the retained out-of-range draft and its error back
    mounted.rerender({ isDisabled: false });
    expect(mounted.input.props.value).toBe('61');
    expect(mounted.allValid).toBe(false);
    expect(mounted.field.isInvalid).toBe(true);
    expect(mounted.field.errorMessage).toBeDefined();

    // Disable field and relax max: emit zero callbacks, show controlled value and report valid
    mounted.rerender({ isDisabled: true });
    mounted.rerender({ max: 100 });
    expect(onChange).not.toHaveBeenCalled();
    expect(saved).toBe(12);
    expect(mounted.input.props.value).toBe('12');
    expect(mounted.allValid).toBe(true);
    expect(mounted.field.isInvalid).toBe(false);
    expect(mounted.field.errorMessage).toBeUndefined();

    // Re-enabling reconciles the newly valid retained draft to the caller
    mounted.rerender({ isDisabled: false });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(61);
    expect(saved).toBe(61);
    expect(mounted.input.props.value).toBe('61');
    expect(mounted.allValid).toBe(true);
    expect(mounted.field.isInvalid).toBe(false);
    mounted.unmount();
  });

  it('reports a disabled field invalid when its controlled value is out of range (R4-WR-01)', () => {
    // Probe 1: disabled with an initially out-of-range controlled value
    const outOfRange = mountNumberField({
      label: 'Repeats every (months)',
      value: 100,
      onChange: vi.fn(),
      min: 1,
      max: 60,
      isDisabled: true,
    });
    expect(outOfRange.input.props.value).toBe('100');
    expect(outOfRange.allValid).toBe(false);
    expect(outOfRange.field.isInvalid).toBe(true);
    const errHtml = renderToStaticMarkup(createElement('div', null, outOfRange.field.errorMessage));
    expect(errHtml).toContain('Enter a whole number from 1 to 60.');
    outOfRange.unmount();

    // Probe 2: disabled with 3.15, then max tightens from 50 to 3.147
    const tightened = mountNumberField({
      label: 'Goal growth % a year',
      value: 3.15,
      onChange: vi.fn(),
      min: -100,
      max: 50,
      allowDecimal: true,
      isDisabled: true,
    });
    expect(tightened.allValid).toBe(true);
    expect(tightened.field.isInvalid).toBe(false);

    tightened.rerender({ max: 3.147 });
    expect(tightened.allValid).toBe(false);
    expect(tightened.field.isInvalid).toBe(true);
    tightened.unmount();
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

describe('hookTestHarness', () => {
  it('throws on infinite render loops and infinite effect flush loops (R3-WR-03)', () => {
    function RenderLoop() {
      const [count, setCount] = useState(0);
      setCount(count + 1);
      return createElement('div', null, count);
    }
    expect(() => mountComponent(() => RenderLoop(), {})).toThrow(/Too many re-renders/);

    function EffectLoop() {
      const [count, setCount] = useState(0);
      useEffect(() => {
        setCount(count + 1);
      }, [count]);
      return createElement('div', null, count);
    }
    expect(() => mountComponent(() => EffectLoop(), {})).toThrow(/Too many effect flushes/);
  });
});
