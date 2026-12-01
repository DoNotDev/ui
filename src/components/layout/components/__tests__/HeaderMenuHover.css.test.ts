// packages/ui/src/components/layout/components/__tests__/HeaderMenuHover.css.test.ts

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../header/HeaderMenu.css'), 'utf8');

// Owner 2026-12-01 (S13): the burger rows are menu rows (any .dndev-interactive); a ghost Button's
// hover only recolours the label to --primary, invisible in a theme whose --primary is the text colour.
describe('header burger rows hover', () => {
  it('tint like menu rows, except the current page', () => {
    expect(css).toMatch(
      /\.dndev-header-menu-panel\s+\.dndev-interactive:hover:not\(:disabled\):not\(\[data-active='true'\]\) \{\s*background: rgb\(from var\(--primary\) r g b \/ 0\.1\);/
    );
  });
});

describe('header priority menu: no burger jump, last label on the content edge', () => {
  it('hides the unmeasured burger from laptop width up only', () => {
    expect(css).toMatch(/@media \(width >= 1024px\) \{\s*\.dndev-header-priority > \[data-header-burger\]\[data-unmeasured\] \{\s*display: none;/);
  });

  it('hangs the last ghost control\'s end padding past the content edge', () => {
    expect(css).toContain('margin-inline-end: calc(-1 * var(--gap-sm));');
    expect(css).toContain(".dndev-header-priority > [data-header-burger]:not([data-unmeasured]):has(.dndev-interactive[data-variant='ghost'])");
  });
});
