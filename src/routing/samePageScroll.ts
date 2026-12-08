// packages/ui/src/routing/samePageScroll.ts

/**
 * @fileoverview Same-page navigation scroll
 * @description A link or `navigate()` to the page already shown scrolls the page back to
 * the top, as a reload does on a classic site. Single source for Next.js (InternalLink,
 * useNavigate) and Vite (scroll restoration in RootLayout).
 *
 * @version 0.1.0
 * @since 0.3.14
 * @author AMBROISE PARK Consulting
 */

import { stripTrailingSlash } from '@donotdev/core';

/** The page's scroll container: DnDevLayout's `<main>` (`overflow-y: auto`), not the window */
export const MAIN_SCROLL_SELECTOR = 'main[role="main"]';

/**
 * Comparable form of a page URL: pathname without trailing slash, plus the query.
 * Two URLs with the same key show the same page.
 *
 * @param pathname - URL pathname (percent-encoded, as `location.pathname` gives it)
 * @param search - URL query, with its `?` (as `location.search` gives it)
 * @returns The page key
 *
 * @version 0.1.0
 * @since 0.3.14
 * @author AMBROISE PARK Consulting
 */
export function pageUrlKey(pathname: string, search: string): string {
  return stripTrailingSlash(pathname) + search;
}

/**
 * Scroll the page's `<main>` back to the top: smooth, instant when the visitor's system
 * asks for reduced motion. Client only.
 *
 * @version 0.1.0
 * @since 0.3.14
 * @author AMBROISE PARK Consulting
 */
export function scrollMainToTop(): void {
  const main = document.querySelector(MAIN_SCROLL_SELECTOR);
  if (!main) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  main.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
}

/**
 * Next.js: call before navigating to `href`. When `href` is the page already shown (same
 * path and query, no `#hash`), scroll `<main>` to the top: the App Router renders nothing
 * new for the current URL, so it never scrolls. A `#hash` target keeps the router's own
 * anchor scroll. Client only (event handlers).
 *
 * @param href - Target URL, as the link renders it (localized, absolute path)
 *
 * @version 0.1.0
 * @since 0.3.14
 * @author AMBROISE PARK Consulting
 */
export function scrollToTopIfCurrentUrl(href: string): void {
  const url = new URL(href, window.location.href);
  if (
    !url.hash &&
    url.origin === window.location.origin &&
    pageUrlKey(url.pathname, url.search) ===
      pageUrlKey(window.location.pathname, window.location.search)
  ) {
    scrollMainToTop();
  }
}
