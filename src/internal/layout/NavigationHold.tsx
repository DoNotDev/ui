// packages/ui/src/internal/layout/NavigationHold.tsx

/**
 * @fileoverview Keeps the current page on screen until the next one has its data
 * @description Rendered by DnDevLayout after the page. An in-app navigation is a React
 * transition: while this component suspends, React keeps the page already shown (and the
 * progress bar of `useNavigationProgress` runs).
 *
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { useEffect, useRef } from 'react';

import { pendingNavigationReads } from '@donotdev/core';

/**
 * Suspends the render of a route not shown yet while its first reads are in flight. The route on
 * screen never suspends: only a navigation renders another one, always in a transition. It is
 * the layout's last child, so the page has rendered and started its reads (`useQuery`); a read
 * that depends on another one starts on the next pass, and holds in turn.
 *
 * @param props - `route`: the rendered route path
 * @returns Nothing
 * @throws {Promise<unknown>} Suspends until the reads settle
 * @internal
 */
export function NavigationHold({ route }: { route: string }): null {
  const shown = useRef(route);
  useEffect(() => {
    shown.current = route;
  }, [route]);

  const reads = route === shown.current ? null : pendingNavigationReads();
  // Thrown, not `use()`d: each pass waits for a new promise (the reads of that pass)
  if (reads) throw reads;
  return null;
}
