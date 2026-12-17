// @vitest-environment node
// packages/ui/src/__tests__/rsc-explicit-exports.test.ts

/**
 * `@donotdev/ui/rsc` (`src/rsc.ts`) lists its exports by name. With top-level
 * `export *` over the seven barrels, a server component importing one name made Next
 * ship every `'use client'` module reachable through them in the page's first-load JS
 * (measured on shopkb: 2.72 MB raw with stars, 2.57 MB with named exports).
 *
 * 1. No top-level `export *` in `rsc.ts`.
 * 2. Every value and type exported by the seven barrels (nested `export *` followed) is
 *    exported by `rsc.ts`, except the footer names the `.rsc` versions shadow.
 * 3. `rsc.ts` exports nothing the barrels do not (besides the `.rsc` footer pieces).
 *
 * The barrel export lists come from the TypeScript compiler API, so they cannot drift.
 *
 * @version 0.1.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { exportNames, parse } from '../../../../vitest.rsc-exports';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..');
const RSC = join(SRC, 'rsc.ts');

/** The barrels `rsc.ts` re-exports, relative to `src/`. */
const BARRELS = [
  'ai/index.ts',
  'components/index.ts',
  'crud/index.ts',
  'data/techLogos.ts',
  'routing/index.ts',
  'styles/index.ts',
  'utils/index.ts',
];

/** Client footer names the `.rsc` versions shadow in `rsc.ts`. */
const SHADOWED = ['FooterBranding', 'FooterCopyright', 'FooterLegalLinks'];

/** Type names only `rsc.ts` exports: the props of the server footer pieces. */
const SERVER_ONLY_TYPES = ['FooterCopyrightServerProps', 'FooterLegalLinksServerProps'];

const barrelNames = BARRELS.map((barrel) => ({ barrel, ...exportNames(join(SRC, barrel)) }));
const rscNames = exportNames(RSC);

describe('@donotdev/ui/rsc explicit exports', () => {
  it('has no top-level `export *`', () => {
    const stars = parse(RSC)
      .statements.filter((stmt) => ts.isExportDeclaration(stmt) && !stmt.exportClause)
      .map((stmt) => stmt.getText());
    expect(stars).toEqual([]);
  });

  it.each(barrelNames)('exports every value and type of $barrel', ({ values, types }) => {
    const missingValues = [...values].filter(
      (n) => !SHADOWED.includes(n) && !rscNames.values.has(n)
    );
    const missingTypes = [...types].filter(
      (n) => !SHADOWED.includes(n) && !rscNames.types.has(n)
    );
    expect({ missingValues, missingTypes }).toEqual({ missingValues: [], missingTypes: [] });
  });

  it('exports nothing the barrels do not', () => {
    const allValues = new Set(barrelNames.flatMap((b) => [...b.values]));
    const allTypes = new Set(barrelNames.flatMap((b) => [...b.types]));
    const extraValues = [...rscNames.values].filter((n) => !allValues.has(n) && !SHADOWED.includes(n));
    const extraTypes = [...rscNames.types].filter(
      (n) => !allTypes.has(n) && !SERVER_ONLY_TYPES.includes(n)
    );
    expect({ extraValues, extraTypes }).toEqual({ extraValues: [], extraTypes: [] });
  });
});
