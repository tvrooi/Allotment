import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Combobox } from './Combobox';

type Props = Parameters<typeof Combobox>[0];
const noop = () => {};
const ACCOUNTS = [
  { value: 'everyday', label: 'Everyday' },
  { value: 'savings', label: 'Savings' },
];
const render = (props: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(Combobox, {
      label: 'Account',
      items: ACCOUNTS,
      value: '',
      onChange: noop,
      ...props,
    } as Props),
  );

const input = (html: string) => html.match(/<input([^>]*role="combobox"[^>]*)>/)?.[1] ?? '';
const group = (html: string) => html.match(/<div([^>]*role="group"[^>]*)>/)?.[1] ?? '';
const attr = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
const classes = (tag: string) => (attr(tag, 'class') ?? '').split(' ');

// A type check, run by the client build (tsc -b), not by Vitest: E-03, a Combobox without a
// label or an aria-label has no accessible name, so its props refuse it
// @ts-expect-error a Combobox needs a label or an aria-label
export const unnamed = () => createElement(Combobox, { value: '', onChange: noop, items: [] });

describe('Combobox', () => {
  it('is a text input with the combobox role, named by its visible label', () => {
    const html = render();
    const tag = input(html);
    expect(tag).not.toBe('');
    const labelId = html.match(/<label[^>]*id="([^"]*)"[^>]*>Account/)?.[1];
    expect(labelId).toBeTruthy();
    expect(attr(tag, 'aria-labelledby')?.split(' ')).toContain(labelId);
  });

  it('named only by aria-label, the input carries it', () => {
    const html = render({ label: undefined, 'aria-label': 'Payee' });
    expect(html).not.toContain('<label');
    expect(attr(input(html), 'aria-label')).toBe('Payee');
  });

  it('the group has the field height and look; sm is 32 px', () => {
    expect(classes(group(render()))).toEqual(
      expect.arrayContaining(['h-10', 'rounded-md', 'border', 'border-border']),
    );
    expect(classes(group(render({ fieldSize: 'sm' })))).toContain('h-8');
    expect(classes(group(render({ fieldSize: 'sm' })))).not.toContain('h-10');
  });

  it('shows the placeholder in the tertiary colour', () => {
    const tag = input(render({ placeholder: 'Choose an account' }));
    expect(attr(tag, 'placeholder')).toBe('Choose an account');
    expect(classes(tag)).toContain('placeholder:text-text-tertiary');
  });

  it('shows the chosen option label in the field', () => {
    expect(attr(input(render({ value: 'savings' })), 'value')).toBe('Savings');
  });

  it('disabled, invalid and read-only reach the group and the input', () => {
    expect(group(render({ isDisabled: true }))).toMatch(/ data-disabled="true"/);
    expect(input(render({ isDisabled: true }))).toMatch(/ disabled=""/);
    expect(group(render({ isInvalid: true }))).toMatch(/ data-invalid="true"/);
    expect(attr(input(render({ isInvalid: true })), 'aria-invalid')).toBe('true');
    expect(group(render({ isReadOnly: true }))).toMatch(/ data-readonly="true"/);
    const readOnly = input(render({ isReadOnly: true }));
    expect(readOnly).toMatch(/ readOnly=""/i);
    expect(readOnly).not.toMatch(/ disabled=""/);
    expect(group(render())).not.toMatch(/ data-(invalid|readonly|disabled)=/);
  });

  it('uses no hex colour and no opacity dimming', () => {
    const html = render({ isDisabled: true, isInvalid: true, description: 'Where it was paid' });
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/opacity-/);
  });

  it('the description sits under the field and describes the input', () => {
    const html = render({ description: 'Where it was paid' });
    const id = html.match(/id="([^"]*)"[^>]*>Where it was paid/)?.[1];
    expect(id).toBeTruthy();
    expect(attr(input(html), 'aria-describedby')?.split(' ')).toContain(id);
  });

  it('takes extra classes on the input, for a wrapper with its own text size', () => {
    expect(classes(input(render({ inputClassName: 'text-base' })))).toContain('text-base');
  });
});

describe('Combobox clearing and messages', () => {
  const clear = (html: string) => html.match(/<button[^>]*aria-label="(Clear [^"]*)"/)?.[1];

  it('an optional Combobox with a value has a Clear button named by its visible label', () => {
    const html = render({ optional: true, value: 'savings' });
    expect(clear(html)).toBe('Clear Account');
    expect(html).not.toContain('undefined');
  });

  it('named only by aria-label, the Clear button names that', () => {
    const html = render({
      label: undefined,
      'aria-label': 'Payee',
      optional: true,
      value: 'savings',
    });
    expect(clear(html)).toBe('Clear Payee');
    expect(html).not.toContain('undefined');
  });

  it('errorLabel names the Clear button when given', () => {
    expect(clear(render({ optional: true, value: 'savings', errorLabel: 'the account' }))).toBe(
      'Clear the account',
    );
  });

  it('a caller-owned custom text counts as a value to clear', () => {
    expect(clear(render({ optional: true, allowsCustomValue: true, inputValue: 'Cash jar' }))).toBe(
      'Clear Account',
    );
  });

  it('there is no Clear button with no value, when not optional, disabled or read-only', () => {
    expect(clear(render({ optional: true }))).toBeUndefined();
    expect(clear(render({ value: 'savings' }))).toBeUndefined();
    expect(clear(render({ optional: true, value: 'savings', isDisabled: true }))).toBeUndefined();
    expect(clear(render({ optional: true, value: 'savings', isReadOnly: true }))).toBeUndefined();
  });

  it('the Clear and chevron buttons are 44 px targets on phones', () => {
    const html = render({ optional: true, value: 'savings' });
    const buttons = [...html.matchAll(/<button([^>]*)>/g)].map(([, tag]) => classes(tag));
    expect(buttons).toHaveLength(2);
    for (const button of buttons)
      expect(button).toEqual(expect.arrayContaining(['max-md:min-h-11', 'max-md:min-w-11']));
  });

  it('a required, invalid Combobox with no message names its visible label', () => {
    const html = render({ isRequired: true, isInvalid: true });
    expect(html).toContain('Select Account to continue');
    expect(html).not.toContain('undefined');
  });

  it('a required, invalid Combobox named only by aria-label names that', () => {
    const html = render({
      label: undefined,
      'aria-label': 'Payee',
      isRequired: true,
      isInvalid: true,
    });
    expect(html).toContain('Select Payee to continue');
    expect(html).not.toContain('undefined');
  });

  it('a supplied errorMessage wins over the default line', () => {
    const html = render({ isRequired: true, isInvalid: true, errorMessage: 'Pick a live account' });
    expect(html).toContain('Pick a live account');
    expect(html).not.toContain('to continue');
  });

  it("fieldClassName replaces the field's box and buttons with the caller's input classes", () => {
    const html = render({ fieldClassName: 'block w-full bg-transparent text-sm' });
    expect(classes(group(html))).toEqual(['w-full']);
    expect(classes(input(html))).toEqual([
      'min-w-0',
      'flex-1',
      'block',
      'w-full',
      'bg-transparent',
      'text-sm',
    ]);
    expect(html).not.toContain('<button');
  });
});
