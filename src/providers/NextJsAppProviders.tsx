'use client';
// packages/ui/src/providers/NextJsAppProviders.tsx

/**
 * @fileoverview NextJsAppProviders component
 * @description Next.js-specific app providers with SSR support
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { useRouter, useServerInsertedHTML } from 'next/navigation';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
// No react-helmet-async on Next: React 19 hoists <title>/<meta>/<link> to <head>
// natively (see HeadTags). Rendering Helmet on the server throws (`document`),
// which is what blocked SSR. Vite keeps HelmetProvider in ViteAppProviders.

import type { ComponentType, ReactNode } from 'react';

import { ReactQueryStreamedHydration } from '@tanstack/react-query-next-experimental';

import {
  AppConfigProvider,
  AuthSessionProvider,
  createTranslationRecorder,
  getI18nInstance,
  getLanguageRouting,
  getProvider,
  getRequestLanguage,
  hasProvider,
  isMultilingual,
  LanguageNavigationProvider,
  preloadLanguage,
  QueryProviders,
  useNavigationStore,
  RequestLanguageProvider,
  TRANSLATION_SCRIPT_ATTRIBUTE,
} from '@donotdev/core';
import { useConsent } from '@donotdev/core';
import type {
  AppProvidersProps,
  LanguageNavigate,
  LanguagePrefetch,
  LayoutFrame,
} from '@donotdev/core';
// Platform-specific hooks via conditional exports
import { useUrlLanguage } from '@donotdev/ui/routing/hooks';

import { useCookieNoticeRequired } from '../components/cookie-consent/useCookieNoticeRequired';
import { NextJsStoresInitializer } from '../internal/initializers/NextJsStoresInitializer';
import { AutoMetaTags } from '../internal/layout/components/AutoMetaTags';
import FaviconHead from '../internal/layout/components/FaviconHead';
import { DnDevLayout } from '../internal/layout/DnDevLayout';
import { SentryInitializer } from '../internal/providers/SentryInitializer';
import { UIProviders } from '../internal/providers/UIProviders';
import { AuthReturnTo } from '../routing/AuthReturnTo';
import { useIsNotFoundDocument } from '../routing/NotFoundDocument';
import { PasswordResetCallback } from '../utils/useAuthSafe';
import { ChatBot } from '../utils/useChatbotSafe';

// Null fallback for lazy components that fail to load (e.g., optional auth dependency absent)
const NullFallback = () => null;

// Lazy load client-only components — each wrapped with catch to prevent hanging
// if an optional dependency (e.g., @donotdev/auth) is not installed.
const CookieConsent = lazy(() =>
  import('../components/cookie-consent/CookieConsent').catch(
    (): { default: typeof NullFallback } => ({ default: NullFallback })
  )
);
const PWAUpdateNotification = lazy(() =>
  import('../internal/layout/components/PWAUpdateNotification')
    .then((m) => ({ default: m.default }))
    .catch((): { default: typeof NullFallback } => ({ default: NullFallback }))
);
const RedirectOverlay = lazy(() =>
  import('../components/common/RedirectOverlay')
    .then((m) => ({ default: m.RedirectOverlay }))
    .catch((): { default: typeof NullFallback } => ({ default: NullFallback }))
);

/**
 * ConsentBanner - Lazy loaded consent component
 * Only shows if user hasn't consented yet
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
function ConsentBanner() {
  const hasConsented = useConsent('hasConsented');
  const showBanner = useConsent('showBanner');
  const noticeRequired = useCookieNoticeRequired();

  // Only strictly necessary cookies: no banner, and the banner chunk is never loaded
  if (!noticeRequired) return null;
  if (hasConsented && !showBanner) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <CookieConsent />
    </Suspense>
  );
}

/**
 * Language of the render. 2+ languages: the URL's (`/en/…`, the default language at
 * the root; the generated proxy already moved a first visit to the visitor's
 * language). One language: from the request headers (language cookie >
 * Accept-Language > fallback). Same inputs on the server and in the hydration pass.
 */
function useRenderLanguage(
  serverCookies: string | undefined,
  acceptLanguage: string | null | undefined
): string {
  const urlLanguage = useUrlLanguage();
  const multilingual = isMultilingual(getLanguageRouting().languages);
  const requestLanguage = useMemo(
    () => getRequestLanguage(serverCookies, acceptLanguage),
    [serverCookies, acceptLanguage]
  );
  return multilingual ? urlLanguage : requestLanguage;
}

/**
 * The live i18n instance follows the render language: a language switch navigates
 * client-side to the other language's URL, and the page re-renders in it.
 */
function useFollowLanguage(language: string): void {
  useEffect(() => {
    const instance = getI18nInstance();
    if (instance.language !== language) void instance.changeLanguage(language);
  }, [language]);
}

/**
 * Translations of the server render for the hydration pass. The server renders from
 * every translation; the browser JS carries only the eager namespaces. The lazy
 * namespaces this request's render read (recorded by useTranslation) go into the HTML at
 * each flush, as `<script type="application/json" data-dndev-i18n>` (data, never run: no
 * CSP change), and the browser reads them before hydrating: the first paint needs no
 * request and never shows keys.
 *
 * @returns The request's recorder, for RequestLanguageProvider
 */
function useTranslationTransfer() {
  // One per request on the server (this component renders once per document)
  const [recorder] = useState(createTranslationRecorder);
  useServerInsertedHTML(() => {
    const json = recorder.takeScriptText();
    if (json === null) return null;
    return (
      <script
        type="application/json"
        {...{ [TRANSLATION_SCRIPT_ATTRIBUTE]: '' }}
        dangerouslySetInnerHTML={{ __html: json }}
      />
    );
  });
  return recorder;
}

/**
 * NextJsAppProviders - Next.js platform-specific app providers
 *
 * Clean provider hierarchy with configuration via context (no prop drilling).
 *
 * Language: the URL's with 2+ languages (one URL per language), else the request's
 * (`serverCookies` / `acceptLanguage`). Language switchers navigate client-side to the
 * other language's URL (LanguageNavigationProvider, Next router), once its translations
 * in use are loaded (progress bar on meanwhile); pointing at a language prefetches its
 * page. Translations: the page's HTML carries the lazy namespaces the server render
 * read (useTranslationTransfer); the others load per namespace when a component needs
 * them, and the rest of the language when the browser is idle.
 *
 * Provider hierarchy:
 * 1. AppConfigProvider (configuration context)
 * 2. AutoMetaTags (SEO head, server-rendered; no Helmet on Next)
 * 3. NextJsStoresInitializer (store setup, SSR-safe)
 * 4. QueryProviders (React Query)
 * 5. UIProviders (design system)
 * 6. Layout + Content (`frame`: the app's server-rendered header / footer)
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 *
 * @example
 * ```tsx
 * <NextJsAppProviders
 * config={{ app: { name: 'My App' } }}
 * >
 * {children}
 * </NextJsAppProviders>
 * ```
 */
export interface NextJsAppProvidersProps extends AppProvidersProps {
  /**
   * The request's `Cookie` header, passed by the app's root layout. The server render
   * and the client's hydration pass read the language cookie and the auth session
   * from it, so both render the visitor's language and signed-in state. Inside a
   * NotFoundDocument (the 404 pages) the auth session is unknown, whatever this says.
   */
  serverCookies?: string;
  /** The request's `Accept-Language` header, passed by the app's root layout. */
  acceptLanguage?: string | null;
  /**
   * The app's server frame (`src/app/AppFrame.tsx`), passed by the generated layouts
   * through ClientLayout: header / footer content rendered on the server, placed by
   * DnDevLayout in its zones. Only its islands hydrate.
   */
  frame?: LayoutFrame;
}

/**
 * Auth session snapshot of the request, `null` when it cannot tell: no cookie header, no
 * auth provider, or a 404 document (NotFoundDocument). A 404 document is rendered once
 * and served to every visitor, signed in or not, so its `serverCookies=""` is not this
 * visitor's: read as signed out, it seeded a false identity, the provider's session then
 * reset the query cache and refreshed the router (onQueryCacheIdentityChange), whose RSC
 * request for the URL answers 404, which Next turns into a full reload: a reload loop.
 */
function readAuthSnapshot(
  cookieHeader: string | undefined,
  notFoundDocument: boolean
) {
  if (notFoundDocument || cookieHeader === undefined || !hasProvider('auth'))
    return null;
  return getProvider('auth').readSessionSnapshot?.(cookieHeader) ?? null;
}

export function NextJsAppProviders(props: NextJsAppProvidersProps) {
  const {
    config = {},
    layout,
    children,
    serverCookies,
    acceptLanguage,
    customStores,
    frame,
  } = props;
  // Same URL and header values on the server and in the hydration pass → same language
  // and signed-in state on both, so the first paint is final (no keys, no auth swap).
  const language = useRenderLanguage(serverCookies, acceptLanguage);
  useFollowLanguage(language);
  const translationRecorder = useTranslationTransfer();
  // Language switchers (core) open the other language's URL through the Next router, once
  // the target language's translations in use are loaded (the page then switches at once)
  const router = useRouter();
  const startNavigation = useNavigationStore((state) => state.startNavigation);
  const navigateToLanguage: LanguageNavigate = (url, target) => {
    startNavigation();
    void preloadLanguage(target).then(() =>
      router.push(url, { scroll: false })
    );
  };
  // Pointing at a language in a switcher: its page is prefetched
  const prefetchLanguage: LanguagePrefetch = (url) => {
    router.prefetch(url);
  };
  const notFoundDocument = useIsNotFoundDocument();
  const authSnapshot = useMemo(
    () => readAuthSnapshot(serverCookies, notFoundDocument),
    [serverCookies, notFoundDocument]
  );
  // SSR is the default for Next apps: render the provider tree on the server so
  // page content is present in the initial HTML (crawlable, real SSR). An app
  // opts OUT with appConfig.ssr === false, restoring the legacy client-only
  // render (the tree mounts after hydration). Hooks are still called
  // unconditionally to keep render order stable.
  const ssr = config.ssr !== false;
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!ssr && !isMounted) {
    return <>{children}</>;
  }

  return (
    <RequestLanguageProvider language={language} recorder={translationRecorder}>
      <LanguageNavigationProvider
        navigate={navigateToLanguage}
        prefetch={prefetchLanguage}
      >
        <AuthSessionProvider snapshot={authSnapshot}>
          <AppConfigProvider config={config} platform="nextjs">
            <SentryInitializer />
            <NextJsStoresInitializer
              serverCookies={serverCookies}
              customStores={customStores}
            >
              {/* Favicon tags, in the server HTML (useFaviconConfig() + asset manifest) */}
              <FaviconHead />

              <QueryProviders>
                {/* Queries read during the server render (CRUD lists) stream to the
                  browser cache with the HTML, so the hydration pass reads the same data
                  as the server: no loading state, no layout swap on first paint. */}
                <ReactQueryStreamedHydration>
                  <UIProviders>
                    {/* SEO: same head as Vite (title, description, canonical, og, JSON-LD), in the
                      server HTML. On routes whose page sets its identity on the server
                      (routes.manifest.serverMetadataPaths: entity pages, blog posts, a page's own
                      generateMetadata) it emits the site-level tags only. */}
                    <AutoMetaTags />

                    {/* Layout - uses config hooks internally */}
                    <DnDevLayout layout={layout} frame={frame}>
                      {children}
                    </DnDevLayout>

                    {/* Cookie consent */}
                    <ConsentBanner />

                    {/* Auth return-to after OAuth redirect */}
                    <AuthReturnTo />

                    {/* Password reset overlay - auto-detects from URL hash / store */}
                    <PasswordResetCallback />

                    {/* PWA update notification - auto-injected when PWA enabled */}
                    <Suspense fallback={null}>
                      <PWAUpdateNotification />
                    </Suspense>

                    {/* Redirect overlay - auto-shown by billing/auth hooks */}
                    <Suspense fallback={null}>
                      <RedirectOverlay />
                    </Suspense>

                    {/* Decision-tree bot: only with appConfig.ai.chatbot (lazy chunk, own boundary) */}
                    <ChatBot />
                  </UIProviders>
                </ReactQueryStreamedHydration>
              </QueryProviders>
            </NextJsStoresInitializer>
          </AppConfigProvider>
        </AuthSessionProvider>
      </LanguageNavigationProvider>
    </RequestLanguageProvider>
  );
}
