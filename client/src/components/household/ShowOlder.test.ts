import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShowOlder } from './ShowOlder';

describe('ShowOlder', () => {
  it('renders nothing when there are no older entries', () => {
    expect(renderToStaticMarkup(createElement(ShowOlder, { older: 0, onClick: () => {} }))).toBe(
      '',
    );
  });

  it('renders the remaining count when older entries exist', () => {
    const html = renderToStaticMarkup(createElement(ShowOlder, { older: 42, onClick: () => {} }));
    expect(html).toContain('Show older (42)');
  });
});
