// packages/ui/src/styles/__tests__/sidebarTop.css.test.ts

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../layout-variables.css'), 'utf8');

// Owner 2026-12-01: a short or folded sidebar menu starts at the top, not centred mid-column.
describe('sidebar menu', () => {
  it('starts at the top of its zone', () => {
    const start = css.indexOf('.sidebar-content {');
    expect(start).toBeGreaterThan(-1);
    const body = css.slice(start, css.indexOf('}', start));
    expect(body).toContain('justify-content: flex-start;');
    expect(body).not.toContain('center');
  });
});
