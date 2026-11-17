import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Switch } from './Switch';

type Props = Parameters<typeof Switch>[0];
const noop = () => {};
const render = (props: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(Switch, {
      checked: false,
      onCheckedChange: noop,
      'aria-label': 'Sample setting',
      ...props,
    } as Props),
  );

// The track is the visible span after the hidden input; the thumb is the span inside it
const track = (html: string) => html.match(/<span aria-hidden="true" class="([^"]*)"/)?.[1] ?? '';
const thumb = (html: string) =>
  html.match(/<span aria-hidden="true" class="[^"]*"><span class="([^"]*)"/)?.[1] ?? '';

// A type check, run by the client build (tsc -b), not by Vitest: E-03, a Switch without a
// visible label or an aria-label has no accessible name, so its props refuse it
// @ts-expect-error a Switch needs children or an aria-label
export const unnamed = () => createElement(Switch, { checked: false, onCheckedChange: noop });

describe('Switch', () => {
  it('an enabled switch is an input with role switch and a brand track when on', () => {
    const html = render({ checked: true });
    expect(html).toMatch(/<input[^>]*role="switch"/);
    expect(html).toMatch(/<input[^>]*checked=""/);
    expect(track(html)).toContain('bg-brand-600');
    expect(thumb(html)).toContain('translate-x-4');
    expect(thumb(html)).toContain('bg-brand-contrast');
  });

  it('an enabled switch that is off has the tertiary track and no brand colour', () => {
    const html = render({ checked: false });
    expect(track(html)).toContain('bg-text-tertiary');
    expect(html).not.toMatch(/bg-brand-/);
    expect(thumb(html)).not.toContain('translate-x-4');
  });

  it.each([false, true])(
    'a disabled switch reads as disabled, with no brand colour or dimming (checked: %s, #264)',
    (checked) => {
      const html = render({ checked, disabled: true });
      expect(html).toMatch(/<input[^>]*disabled=""/);
      expect(html).not.toMatch(/bg-brand-/);
      expect(html).not.toMatch(/opacity-/);
      expect(track(html)).toContain('bg-surface-alt');
      expect(track(html)).toContain('ring-inset');
      expect(track(html)).toContain('ring-border');
      expect(thumb(html)).toContain('bg-text-disabled');
      // The thumb still shows whether the setting is on
      if (checked) expect(thumb(html)).toContain('translate-x-4');
      else expect(thumb(html)).not.toContain('translate-x-4');
    },
  );

  it('a read-only switch has the read-only look and aria-readonly, not the disabled one', () => {
    const off = render({ checked: false, readOnly: true });
    expect(off).toMatch(/<input[^>]*aria-readonly="true"/);
    expect(off).not.toMatch(/<input[^>]*disabled=""/);
    expect(track(off)).toContain('bg-surface-alt');
    expect(track(off)).toContain('cursor-default');
    expect(track(off)).not.toContain('cursor-not-allowed');
    expect(thumb(off)).not.toContain('bg-text-disabled');

    const on = render({ checked: true, readOnly: true });
    expect(track(on)).toContain('bg-text-secondary');
    expect(thumb(on)).toContain('translate-x-4');
    expect(on).not.toMatch(/bg-brand-/);
  });

  it('an invalid switch has a negative ring around its track', () => {
    const html = render({ isInvalid: true });
    expect(html).toMatch(/<input[^>]*aria-invalid="true"/);
    expect(track(html)).toContain('ring-negative');
  });

  it('a visible label names the switch and sits on the side asked for', () => {
    const end = render({ 'aria-label': undefined, children: 'Weekly summary' });
    expect(end).toContain('Weekly summary');
    expect(end).not.toContain('aria-label=');
    expect(end.indexOf('aria-hidden="true"')).toBeLessThan(end.indexOf('Weekly summary'));

    const start = render({
      'aria-label': undefined,
      children: 'Weekly summary',
      labelSide: 'start',
    });
    expect(start.indexOf('Weekly summary')).toBeLessThan(start.indexOf('aria-hidden="true"'));
  });

  it('the hit area is 44 px with or without a visible label', () => {
    for (const html of [render(), render({ 'aria-label': undefined, children: 'Weekly summary' })])
      expect(html).toMatch(/<label[^>]*class="[^"]*min-h-11 min-w-11/);
  });

  it('uses design tokens only, never a hex colour', () => {
    for (const props of [
      {},
      { checked: true },
      { disabled: true },
      { readOnly: true, checked: true },
      { isInvalid: true },
    ])
      expect(render(props)).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});
