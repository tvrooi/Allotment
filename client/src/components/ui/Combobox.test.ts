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
});
