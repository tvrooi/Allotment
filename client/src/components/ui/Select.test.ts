import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Select } from './Select';

type Props = Parameters<typeof Select>[0];
const noop = () => {};
const FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];
const render = (props: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(Select, {
      label: 'Frequency',
      value: '',
      onChange: noop,
      options: FREQUENCIES,
      ...props,
    } as Props),
  );

const trigger = (html: string) => html.match(/<button([^>]*)>/)?.[1] ?? '';
const attr = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
const classes = (tag: string) => (attr(tag, 'class') ?? '').split(' ');

// A type check, run by the client build (tsc -b), not by Vitest: E-03, a Select without a
// label or an aria-label has no accessible name, so its props refuse it
// @ts-expect-error a Select needs a label or an aria-label
export const unnamed = () => createElement(Select, { value: '', onChange: noop, options: [] });

describe('Select on desktop', () => {
  it('is a button trigger with the field height, and no native select the person can see', () => {
    const html = render();
    const button = trigger(html);
    expect(attr(button, 'aria-haspopup')).toBe('listbox');
    expect(classes(button)).toEqual(expect.arrayContaining(['h-10', 'rounded-md', 'border']));
    // React Aria keeps a hidden native select for forms and autofill, inside an aria-hidden box
    for (const select of html.matchAll(/<select/g)) {
      const before = html.slice(0, select.index);
      expect(before.lastIndexOf('aria-hidden="true"')).toBeGreaterThan(
        before.lastIndexOf('<button'),
      );
    }
  });

  it('labels it with a span, and shows the placeholder in the tertiary colour', () => {
    const html = render({ placeholder: 'Choose how often' });
    expect(html).toMatch(/<span[^>]*id="[^"]*"[^>]*>Frequency/);
    expect(html).not.toMatch(/<label[^>]*>Frequency/);
    expect(html).toMatch(/<span[^>]*class="[^"]*text-text-tertiary[^"]*"[^>]*>Choose how often/);
  });

  it('shows the chosen label, not the placeholder', () => {
    const html = render({ value: 'monthly', placeholder: 'Choose how often' });
    expect(html).toContain('Monthly');
    expect(html).not.toContain('Choose how often');
  });

  it('fieldSize sm gives the 32 px height', () => {
    expect(classes(trigger(render({ fieldSize: 'sm' })))).toContain('h-8');
    expect(classes(trigger(render({ fieldSize: 'sm' })))).not.toContain('h-10');
  });

  it('disabled, invalid and read-only reach the trigger as attributes', () => {
    expect(trigger(render({ isDisabled: true }))).toMatch(/ data-disabled="true"/);
    expect(trigger(render({ isDisabled: true }))).toMatch(/ disabled=""/);
    expect(trigger(render({ isInvalid: true }))).toMatch(/ data-invalid="true"/);
    const readOnly = trigger(render({ isReadOnly: true }));
    expect(readOnly).toMatch(/ data-readonly="true"/);
    expect(readOnly).toMatch(/ aria-readonly="true"/);
    // Read-only stays focusable: it is never disabled
    expect(readOnly).not.toMatch(/ disabled=""/);
    expect(trigger(render())).not.toMatch(/ data-(invalid|readonly|disabled)=/);
  });

  it('uses no hex colour and no opacity dimming', () => {
    const html = render({ isDisabled: true, isInvalid: true, description: 'How often it repeats' });
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/opacity-/);
  });

  it('a required, invalid Select with no message names its visible label', () => {
    const html = render({ label: 'Account type', isRequired: true, isInvalid: true });
    expect(html).toContain('Select Account type to continue');
    expect(html).not.toContain('undefined');
  });

  it('a required, invalid Select named only by aria-label names that', () => {
    const html = renderToStaticMarkup(
      createElement(Select, {
        'aria-label': 'Frequency',
        value: '',
        onChange: noop,
        options: FREQUENCIES,
        isRequired: true,
        isInvalid: true,
      }),
    );
    expect(html).toContain('Select Frequency to continue');
    expect(html).not.toContain('undefined');
  });

  it('errorLabel names the subject, and a supplied errorMessage wins', () => {
    expect(
      render({ label: 'Type', errorLabel: 'an account type', isRequired: true, isInvalid: true }),
    ).toContain('Select an account type to continue');
    const html = render({ isRequired: true, isInvalid: true, errorMessage: 'Pick one we support' });
    expect(html).toContain('Pick one we support');
    expect(html).not.toContain('to continue');
  });

  it('the description sits under the trigger and describes it', () => {
    const html = render({ description: 'How often it repeats' });
    const id = html.match(/id="([^"]*)"[^>]*>How often it repeats/)?.[1];
    expect(id).toBeTruthy();
    expect(attr(trigger(html), 'aria-describedby')?.split(' ')).toContain(id);
  });
});
