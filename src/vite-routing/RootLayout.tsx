'use client';
// packages/ui/src/vite-routing/RootLayout.tsx

/**
 * @fileoverview RootLayout - Root route layout component
 * @description Wraps all routes with QueryProviders, UIProviders, and Layout
 *
 * This component is rendered as the root route element in the React Router v7
 * data router configuration. It provides the core provider hierarchy for all
 * routes in the application.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { Suspense, lazy, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, UNSAFE_DataRouterStateContext, useLocation } from 'react-router-dom';

import { Spinner } from '@donotdev/components';
import { globalEmitter, isClient, QueryProviders } from '@donotdev/core';
import type { LayoutConfig } from '@donotdev/core';

import { DnDevLayout } from '../internal/layout/DnDevLayout';
import { UIProviders } from '../internal/providers/UIProviders';
import { AuthReturnTo } from '../routing/AuthReturnTo';
import { MAIN_SCROLL_SELECTOR, pageUrlKey, scrollMainToTop } from '../routing/samePageScroll';
import { PasswordResetCallback } from '../utils/useAuthSafe';
import { ChatBot } from '../utils/useChatbotSafe';

// Only lazy load non-critical components (not in render path)
const AutoMetaTags = lazy(() =>
  import('../internal/layout/components/AutoMetaTags').then((m) => ({
    default: m.default,
  }))
);
const ConsentBanner = lazy(() =>
  import('../components/cookie-consent/ConsentBanner').then((m) => ({
    default: m.default,
  }))
);
const PWAUpdateNotification = lazy(() =>
  import('../internal/layout/components/PWAUpdateNotification').then((m) => ({
    default: m.default,
  }))
);
const RedirectOverlay = lazy(() =>
  import('../components/common/RedirectOverlay').then((m) => ({
    default: m.RedirectOverlay,
  }))
);

/**
 * CustomScrollRestoration - Scroll restoration for custom scroll containers
 *
 * React Router's <ScrollRestoration /> only works with window-level scrolling.
 * Our layout uses main[role='main'] as the scroll container (overflow-y: auto),
 * so we need custom scroll restoration logic.
 *
 * Behavior:
 * - New navigation (PUSH): Scroll main element to top
 * - Navigation to the page already shown (same path and query, no `#hash`; React Router
 *   gives it a new location key): smooth scroll to top (`scrollMainToTop`), as on Next.js
 * - Back/Forward (POP): Restore previous scroll position
 * - `preventScrollReset` (`navigate(path, { preserveScroll: true })`, React Router's
 *   `<Link preventScrollReset>`): keep the scroll position. Read from the data router's
 *   state, as React Router's own `<ScrollRestoration />` does.
 *
 * @version 0.3.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
function CustomScrollRestoration() {
  const location = useLocation();
  // Same flag React Router's <ScrollRestoration /> reads; set with this location.
  const preventScrollReset = useContext(UNSAFE_DataRouterStateContext)?.preventScrollReset;
  const scrollPositions = useRef<Map<string, number>>(new Map());
  const prevLocationKey = useRef<string | null>(null);
  const prevPageUrl = useRef<string | null>(null);

  useEffect(() => {
    const mainElement = document.querySelector(MAIN_SCROLL_SELECTOR);
    if (!mainElement) return;

    // main is always the sole scroll container (overflow-y: auto)

    // Save scroll position of the page we're leaving
    if (prevLocationKey.current) {
      scrollPositions.current.set(
        prevLocationKey.current,
        mainElement.scrollTop
      );
    }

    // Check if this is a back/forward navigation (POP) by checking saved position
    const saved = scrollPositions.current.get(location.key);
    const pageUrl = pageUrlKey(location.pathname, location.search);

    if (saved !== undefined) {
      // POP navigation - restore scroll position
      requestAnimationFrame(() => {
        mainElement.scrollTop = saved;
      });
    } else if (pageUrl === prevPageUrl.current && !location.hash && !preventScrollReset) {
      // Same page again (logo on the home page, current menu item)
      scrollMainToTop();
    } else if (!preventScrollReset) {
      // PUSH navigation - scroll to top (preserveScroll leaves main where it is)
      mainElement.scrollTop = 0;
    }

    prevLocationKey.current = location.key;
    prevPageUrl.current = pageUrl;

    // Cleanup: Keep only last 20 positions to prevent memory leaks
    if (scrollPositions.current.size > 20) {
      for (const key of scrollPositions.current.keys()) {
        scrollPositions.current.delete(key);
        break;
      }
    }
  }, [location.pathname, location.search, location.hash, location.key]);

  return null;
}

/**
 * FrameworkReadySignal - Signals when framework providers are painted
 *
 * Framework responsibility: Show shell loader while framework sets up (stores, providers).
 * Customer responsibility: Handle their own loading states via Suspense boundaries.
 *
 * This component signals when the FRAMEWORK is ready (providers painted),
 * NOT when customer content is ready. Customer's Suspense fallbacks handle that gap.
 *
 * Uses useLayoutEffect to detect when framework providers (UIProviders wrapper) are painted.
 * Dispatches 'DNDEV_FRAMEWORK_READY' event for shell loader removal coordination.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
function FrameworkReadySignal({ children }: { children: React.ReactNode }) {
  const hasSignaled = useRef(false);
  const frameworkRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isClient() || hasSignaled.current) return;

    const checkAndSignal = () => {
      if (hasSignaled.current) return;

      const element = frameworkRef.current;
      if (!element) return;

      requestAnimationFrame(() => {
        const rect = element.getBoundingClientRect();
        const hasVisibleFramework = rect.width > 0 && rect.height > 0;

        if (hasVisibleFramework) {
          hasSignaled.current = true;
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              globalEmitter.emit('DNDEV_FRAMEWORK_READY');
            });
          });
        }
      });
    };

    checkAndSignal();

    const timeout = setTimeout(() => {
      if (!hasSignaled.current) {
        hasSignaled.current = true;
        globalEmitter.emit('DNDEV_FRAMEWORK_READY');
      }
    }, 500);

    return () => {
      clearTimeout(timeout);
    };
  }, []);

  return <div ref={frameworkRef}>{children}</div>;
}

/**
 * RouteReadySignal - Signals when route content is painted
 *
 * Emits 'DNDEV_ROUTE_READY' event when route content (inside Suspense) is painted.
 * Used in coordination with FrameworkReadySignal to time shell loader removal.
 *
 * Shell loader removed only when BOTH framework AND route are ready,
 * preventing "late arrival" of route content after Header/Footer paint.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
function RouteReadySignal({ children }: { children: React.ReactNode }) {
  const hasSignaled = useRef(false);

  useLayoutEffect(() => {
    if (!isClient() || hasSignaled.current) return;

    // Wait for two animation frames to ensure paint completion
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (hasSignaled.current) return;
        hasSignaled.current = true;
        globalEmitter.emit('DNDEV_ROUTE_READY');
      });
    });
  }, []);

  return <>{children}</>;
}

/**
 * RootLayout props
 */
interface RootDnDevLayoutProps {
  /** Layout configuration */
  layout?: LayoutConfig;
}

/**
 * RootLayout - Root route layout component
 *
 * Provides the core provider hierarchy for all routes:
 * - QueryProviders (React Query)
 * - UIProviders (design system, error boundaries)
 * - AutoMetaTags (SEO)
 * - FrameworkReadySignal (framework initialization signal)
 * - Layout (application layout with slots)
 * - ConsentBanner (cookie consent)
 * - PWAUpdateNotification (PWA update notifications)
 *
 * Wraps <Outlet /> which renders child routes.
 *
 * @param props - RootLayout props
 * @returns Root layout with providers
 *
 * @example
 * ```tsx
 * // Used in route configuration
 * const routes = [
 * {
 * path: '/',
 * element: <RootLayout layout={layoutConfig} />,
 * children: [...]
 * }
 * ];
 * ```
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
export function RootLayout({ layout }: RootDnDevLayoutProps) {
  return (
    <QueryProviders>
      <UIProviders>
        {/* SEO - lazy, non-blocking */}
        <Suspense fallback={null}>
          <AutoMetaTags />
        </Suspense>

        {/* Framework ready signal - dispatches when framework providers are painted */}
        <FrameworkReadySignal>
          {/* Layout with route content - CRITICAL PATH, no lazy */}
          <DnDevLayout layout={layout}>
            <RouteReadySignal>
              {/* One boundary for every route's lazy page: the first load shows the spinner;
                  an in-app navigation (a transition) keeps the current page meanwhile. */}
              <Suspense fallback={<Spinner overlay />}>
                <Outlet />
              </Suspense>
            </RouteReadySignal>
          </DnDevLayout>

          {/* Custom scroll restoration */}
          <CustomScrollRestoration />

          {/* Non-critical lazy components - isolated Suspense */}
          <AuthReturnTo />
          <Suspense fallback={null}>
            <ConsentBanner />
            <PasswordResetCallback />
            <PWAUpdateNotification />
            <RedirectOverlay />
          </Suspense>

          {/* Decision-tree bot: only with appConfig.ai.chatbot (lazy chunk, own boundary) */}
          <ChatBot />
        </FrameworkReadySignal>
      </UIProviders>
    </QueryProviders>
  );
}
