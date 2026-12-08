'use client';
// packages/ui/src/routing/link/InternalLink.next.tsx

/**
 * @fileoverview Next.js internal link
 * @description `next/link` to an app path, so Next prefetches the route (viewport, hover) and
 * navigates client-side. Resolved via the default condition of `@donotdev/ui/routing/link`.
 *
 * @version 0.2.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */

import NextLink from 'next/link';
import type { ReactElement } from 'react';

import { useNavigationStore, useOverlayStore } from '@donotdev/core';
// Platform-specific hooks via conditional exports (default → hooks.next)
import { useLocalizedPath, useRoutePath } from '@donotdev/ui/routing/hooks';

import { useAuthSafe } from '../../utils/useAuthSafe';
import { scrollToTopIfCurrentUrl } from '../samePageScroll';
import { absolutePath } from './absolutePath';
import type { InternalLinkProps } from './types';

/**
 * Internal link (Next.js): renders next/link (a real `<a href>`) in the current language.
 * - `prefetch` true (default), guest: next/link's default (`auto`: static routes fully,
 *   dynamic routes up to the nearest `loading.js`; production only). Guests get the
 *   cached site tree, which `auto` prefetches in full.
 * - `prefetch` true, signed in: `prefetch={true}`, the full route of each visible link.
 *   Signed-in visitors get the per-request session tree (`dndev-session`, dynamic), which
 *   `auto` skips. Signed-in state is `useAuth('isAuthenticated')`: the request's cookie
 *   snapshot on the server and in the hydration pass, the provider's once ready. The
 *   anchor HTML does not depend on it (prefetch runs after mount): no hydration mismatch.
 * - `prefetch` false: no prefetch, signed in or not.
 * - Plain left click: client-side navigation, open overlays closed (same as `navigate()`).
 *   Modifier / middle clicks keep the browser default (new tab). An `onClick` calling
 *   `preventDefault()` cancels the navigation.
 * - Click on a link to the page already shown (same path and query, no `#hash`): the page
 *   scrolls back to the top (`scrollToTopIfCurrentUrl`), as on Vite.
 * - `preserveScroll`: next/link `scroll={false}`, no same-page scroll either.
 *
 * @version 0.3.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */
export function InternalLink({
  path,
  replace,
  preserveScroll,
  prefetch = true,
  children,
  ...anchorProps
}: InternalLinkProps): ReactElement {
  const localize = useLocalizedPath();
  const closeAll = useOverlayStore((state) => state.closeAll);
  const routePath = useRoutePath();
  const startNavigation = useNavigationStore((state) => state.startNavigation);
  const signedIn = useAuthSafe('isAuthenticated');
  const href = localize(absolutePath(path));

  return (
    // Anchor attributes first: the localized `href` always wins. A caller typed loosely (a
    // `LinkComponent` slot handing `href={path}` along with `path`) put the raw, unlocalized
    // path on every English link of the nav menu (owner 2026-12-03).
    <NextLink
      {...anchorProps}
      href={href}
      replace={replace}
      scroll={!preserveScroll}
      prefetch={!prefetch ? false : signedIn ? true : null}
      onNavigate={() => {
        startNavigation(absolutePath(path), routePath);
        closeAll();
        // GOTCHA: on the current URL, Next refreshes the page's dynamic data (skipped for a
        // static, prefetched page; dev is always dynamic) but never scrolls
        // (app-router-state.js). Keep the navigation: top + fresh, as a plain link reload.
        if (!preserveScroll) scrollToTopIfCurrentUrl(href);
      }}
    >
      {children}
    </NextLink>
  );
}
