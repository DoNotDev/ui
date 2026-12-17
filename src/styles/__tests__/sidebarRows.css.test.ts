// packages/ui/src/styles/__tests__/sidebarRows.css.test.ts

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../layout-variables.css'), 'utf8');

// Owner 2026-12-13: the whole sidebar is clickable, so its rows are square and edge to edge.
describe('sidebar and phone menu sheet rows', () => {
  it('are square in every zone and the phone menu sheet, ToggleGroup items excepted', () => {
    const selector =
      ':is(.sidebar-top, .sidebar-content, .sidebar-bottom, .merged-bar-sheet-content)\n  .dndev-interactive:where(:not(.dndev-toggle-group *))';
    const start = css.indexOf(selector);
    expect(start).toBeGreaterThan(-1);
    const body = css.slice(css.indexOf('{', start), css.indexOf('}', start));
    expect(body).toContain('border-radius: 0;');
  });

  it('draw the focus ring inside the control: their containers clip inline', () => {
    const start = css.indexOf('--shadow-focus: var(--shadow-focus-inset);');
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(css.lastIndexOf('}', start), start);
    for (const zone of ['.sidebar-top', '.sidebar-content', '.sidebar-bottom', '.merged-bar-sheet-content']) {
      expect(block).toContain(zone);
    }
  });

  it('phone menu sheet: block padding only, the rows bleed', () => {
    const start = css.lastIndexOf('.merged-bar-sheet-content {');
    const body = css.slice(start, css.indexOf('}', start));
    expect(body).toContain('padding-block: var(--gap-md);');
    expect(body).not.toMatch(/padding(-inline)?:/);
  });

  it('run from the window edge to the resize handle: the zones have no inline inset', () => {
    expect(css).not.toContain('--sidebar-edge-padding');
  });
});
