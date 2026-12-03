// packages/ui/src/components/layout/components/__tests__/HeaderMenuHover.css.test.ts

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../header/HeaderMenu.css'), 'utf8');

// Owner 2026-12-01: the header's controls hover with the shared rule (ghost, nav-link: the tint,
// patterns.css); the header adds no colour or hover rule of its own.
describe('header hover', () => {
  it('has no hover rule of its own', () => {
    expect(css).not.toMatch(/:hover/);
    expect(css).not.toContain('--primary');
  });
});

describe('header priority menu: no burger jump, last label on the content edge', () => {
  it('hides the unmeasured burger from laptop width up only', () => {
    expect(css).toMatch(/@media \(width >= 1024px\) \{\s*\.dndev-header-priority > \[data-header-burger\]\[data-unmeasured\] \{\s*display: none;/);
  });

  it('hangs the last ghost control\'s or nav link\'s end padding past the content edge', () => {
    expect(css).toContain('margin-inline-end: calc(-1 * var(--gap-sm));');
    expect(css).toContain(".dndev-header-priority > [data-header-burger]:not([data-unmeasured]):has(.dndev-interactive:is([data-variant='ghost'], [data-role='nav-link']))");
  });
});
