// packages/ui/src/internal/layout/useFixedFooterHeight.ts

/**
 * @fileoverview Fixed footer row height publication
 * @description Publishes the height of the footer row (the grid row at the bottom of the
 * screen) as `--footer-row-height` on `<html>`, so a bottom `Floating` control sits above
 * it instead of being drawn over it (same contract as `ActionBar` and
 * `--action-bar-height`).
 *
 * @version 0.1.0
 * @since 0.3.8
 * @author AMBROISE PARK Consulting
 */

import { useEffect, type RefObject } from 'react';

/** `<html>` property: block size of the footer row at the bottom of the screen. */
export const FOOTER_ROW_HEIGHT_VAR = '--footer-row-height';

/**
 * Publishes the measured height of the layout's footer row as `--footer-row-height` on
 * `<html>` (ResizeObserver, so a wrapping footer updates it). Only while the footer is a row
 * of the layout grid (`active`: footer mode not `scroll`, and on a phone / tablet only
 * `fixed`); a footer that scrolls inside `<main>` publishes nothing. The property is removed
 * when the footer is not rendered or hidden (preset without footer, height 0), when `active`
 * turns false and on unmount. Effect only: nothing on the server, no `window` / `document` at
 * module level.
 *
 * @param layoutRef - The `.dndev-layout` element, whose direct `<footer>` child is measured
 * @param active - The footer is a grid row (not inside `<main>`)
 * @param footer - The resolved footer element (re-measured when it changes)
 */
export function useFixedFooterHeight(
  layoutRef: RefObject<HTMLElement | null>,
  active: boolean,
  footer: unknown
): void {
  useEffect(() => {
    const rootStyle = document.documentElement.style;
    const element = active
      ? layoutRef.current?.querySelector<HTMLElement>(
          ":scope > footer[role='contentinfo']"
        )
      : null;
    if (!element) {
      rootStyle.removeProperty(FOOTER_ROW_HEIGHT_VAR);
      return;
    }
    const publish = () => {
      const height = element.offsetHeight;
      if (height) rootStyle.setProperty(FOOTER_ROW_HEIGHT_VAR, `${height}px`);
      else rootStyle.removeProperty(FOOTER_ROW_HEIGHT_VAR);
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(element);
    return () => {
      observer.disconnect();
      rootStyle.removeProperty(FOOTER_ROW_HEIGHT_VAR);
    };
  }, [layoutRef, active, footer]);
}
