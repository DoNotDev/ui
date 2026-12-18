'use client';
// packages/ui/src/internal/layout/DnDevLayout.tsx

/**
 * @fileoverview DnDevLayout Component
 * @description Layout orchestrator using zone components.
 * Handles CSS grid setup, data attributes, and zone rendering.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import {
  useLayoutEffect,
  useEffect,
  useRef,
  useMemo,
  Suspense,
  startTransition,
  lazy,
  type ReactNode,
} from 'react';

import { cn, Progress, Stack } from '@donotdev/components';
import type {
  LayoutPreset,
  Density,
  PresetConfig,
  LayoutConfig,
  LayoutFrame,
} from '@donotdev/core';
import { isClient, isNextJs, isDev, useBreakpoint } from '@donotdev/core';
import { useLayout } from '@donotdev/core';
import { useNavigationStore, useTranslation } from '@donotdev/core';
import { useAppConfig } from '@donotdev/core';
import { LAYOUT_PRESET, DENSITY } from '@donotdev/core';
import { useRoutePath } from '@donotdev/ui/routing/hooks';

import Breadcrumbs from '../../components/layout/components/Breadcrumbs';
import { GoToWrapper } from '../../routing';
import { DEFAULT_SLOTS } from './config/defaults';
import { presetRegistry } from './config/presets';
import { NavigationHold } from './NavigationHold';
import { useFixedFooterHeight } from './useFixedFooterHeight';
import { useNavigationProgress } from './useNavigationProgress';
import {
  DnDevHeader,
  DnDevSidebar,
  DnDevFooter,
  DnDevMergedBar,
} from './zones';

const DebugTools = lazy(() => {
  return import('../devtools')
    .then((m) => {
      return { default: m.DebugTools };
    })
    .catch(() => {
      return { default: () => <></> };
    });
});

/**
 * Layout preset to density mapping
 */
const LAYOUT_DENSITY_DEFAULTS: Record<LayoutPreset, Density> = {
  [LAYOUT_PRESET.ADMIN]: DENSITY.COMPACT,
  [LAYOUT_PRESET.MOOLTI]: DENSITY.COMPACT,
  [LAYOUT_PRESET.LANDING]: DENSITY.EXPRESSIVE,
  [LAYOUT_PRESET.GAME]: DENSITY.EXPRESSIVE,
  [LAYOUT_PRESET.DOCS]: DENSITY.STANDARD,
  [LAYOUT_PRESET.BLOG]: DENSITY.STANDARD,
  [LAYOUT_PRESET.PLAIN]: DENSITY.STANDARD,
};

interface DnDevLayoutComponentProps {
  layout?: LayoutConfig;
  /**
   * Server frame (Next): header / footer content rendered by server components, placed
   * in the zones in custom mode. A zone set here and in `layout` throws.
   */
  frame?: LayoutFrame;
  children?: ReactNode;
  className?: string;
}

/**
 * Throws when a zone is set both as server frame and as `layout` slot: one source per zone.
 *
 * @param frame - Server frame
 * @param layout - Layout config
 * @throws When `frame.header` and `layout.header`, or `frame.footer` and `layout.footer`, are both set
 */
function assertOneZoneSource(frame?: LayoutFrame, layout?: LayoutConfig) {
  for (const zone of ['header', 'footer'] as const) {
    if (frame?.[zone] !== undefined && layout?.[zone] !== undefined) {
      throw new Error(
        `[DnDevLayout] The ${zone} is set twice: as server frame (src/app/AppFrame.tsx, frame.${zone}) and as layout.${zone}. Keep one: the server frame for a Next app.`
      );
    }
  }
}

/**
 * DnDevLayout - Layout orchestrator with zone components
 *
 * Renders CSS grid zones using dedicated zone components.
 * Handles data attributes and CSS variable overrides.
 * MergedBar is always rendered - CSS controls visibility.
 *
 * Layout preset is always read from the store via useLayout('layoutPreset').
 * The store is initialized from appConfig.preset and can be changed at runtime
 * via useLayout('setLayoutPreset').
 *
 * `frame` (Next, from the generated layouts through ClientLayout and
 * NextJsAppProviders): the app's header / footer rendered on the server. Each one
 * takes its zone in custom mode, before `layout` and the preset, so its content
 * never hydrates; its islands do.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
export const DnDevLayout = ({
  children,
  layout,
  frame,
  className,
}: DnDevLayoutComponentProps) => {
  assertOneZoneSource(frame, layout);

  // Store is single source of truth for preset
  const preset = useLayout('layoutPreset');
  const routePresetOverride = useLayout('routePresetOverride');
  const isMobile = useBreakpoint('isMobileOrTablet');
  const {
    app,
    features,
    customPresets,
    preset: configPreset,
    density: configDensity,
  } = useAppConfig();
  const debugEnabled = isDev() && features?.debug === true;

  // Subscribe to language changes for zone re-renders
  const { language } = useTranslation('dndev');

  // Layout config props
  const breadcrumbs = layout?.breadcrumbs ?? 'smart';
  const routeHideBreadcrumbs = useLayout('routeHideBreadcrumbs');

  // Route detection for animations
  const pathname = useRoutePath();
  const mainRef = useRef<HTMLElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);

  // Platform content handling
  const content = children;

  // Merge custom presets with built-in registry
  const effectiveRegistry = useMemo((): Record<string, PresetConfig> => {
    if (!customPresets) return presetRegistry;
    return { ...presetRegistry, ...customPresets };
  }, [customPresets]);

  // Effective preset: route override > store > appConfig > fallback.
  // appConfig sits between the store and the fallback on purpose: the store starts
  // at `layoutPreset: null` and only receives appConfig.preset from themeStore's
  // async initialize() (a post-hydration effect). Falling straight through to
  // 'landing' made SSR and the first client paint render the landing chrome for
  // every non-landing app, then swap it out on hydration — a visible flash.
  // appConfig is available synchronously on both server and client, so reading it
  // here makes the first paint already correct; the later store init is a no-op.
  const effectivePreset: LayoutPreset = useMemo(() => {
    return routePresetOverride || preset || configPreset || 'landing';
  }, [routePresetOverride, preset, configPreset]);

  // Get preset config (presets only override what's different, defaults fill the rest)
  const config = useMemo((): PresetConfig => {
    // why: presetRegistry is Record<string, PresetConfig>; `landing` always exists but index access yields `| undefined`
    const presetConfig = (effectiveRegistry[effectivePreset] ??
      presetRegistry.landing) as PresetConfig;
    return {
      name: presetConfig.name,
      header: presetConfig.header,
      sidebar: presetConfig.sidebar,
      footer: presetConfig.footer,
      footerMode: presetConfig.footerMode,
      mobile: presetConfig.mobile,
    };
  }, [effectivePreset, effectiveRegistry]);

  // Footer mode: consumer layout prop > preset config > default (mobile=scroll, desktop=fixed)
  const footerMode = layout?.footerMode ?? config.footerMode;
  const footerInline =
    footerMode === 'scroll' || (isMobile && footerMode !== 'fixed');

  // Resolve header with consumer overrides
  const frameHeader = frame?.header;
  const resolvedHeader = useMemo(() => {
    // Server frame (Next): content rendered on the server, the zone wraps it (custom mode)
    if (frameHeader !== undefined) {
      return <DnDevHeader>{frameHeader}</DnDevHeader>;
    }
    // Function = custom mode: consumer owns zone visuals, DnDevHeader wraps with structural behavior
    if (typeof layout?.header === 'function') {
      return (
        <DnDevHeader>
          <layout.header />
        </DnDevHeader>
      );
    }
    if (typeof config.header === 'function') {
      return <DnDevHeader>{config.header()}</DnDevHeader>;
    }

    // Determine effective header config (mobile overrides desktop when on mobile)
    const effectiveHeader = isMobile
      ? layout?.mobile?.header ||
        config.mobile?.header ||
        layout?.header ||
        config.header
      : layout?.header || config.header;

    if (effectiveHeader && typeof effectiveHeader === 'object') {
      // Priority: consumer mobile > preset mobile > consumer desktop > preset desktop > defaults
      const startSlot =
        isMobile && layout?.mobile?.header?.start !== undefined
          ? layout.mobile.header.start
          : isMobile && config.mobile?.header?.start !== undefined
            ? config.mobile.header.start
            : layout?.header &&
                typeof layout.header === 'object' &&
                layout.header.start !== undefined
              ? layout.header.start
              : (config.header?.start ?? DEFAULT_SLOTS.header.start);
      const centerSlot =
        isMobile && layout?.mobile?.header?.center !== undefined
          ? layout.mobile.header.center
          : isMobile && config.mobile?.header?.center !== undefined
            ? config.mobile.header.center
            : layout?.header &&
                typeof layout.header === 'object' &&
                layout.header.center !== undefined
              ? layout.header.center
              : (config.header?.center ?? DEFAULT_SLOTS.header.center);
      const endSlot =
        isMobile && layout?.mobile?.header?.end !== undefined
          ? layout.mobile.header.end
          : isMobile && config.mobile?.header?.end !== undefined
            ? config.mobile.header.end
            : layout?.header &&
                typeof layout.header === 'object' &&
                layout.header.end !== undefined
              ? layout.header.end
              : (config.header?.end ?? DEFAULT_SLOTS.header.end);
      return (
        <DnDevHeader
          start={startSlot()}
          center={centerSlot()}
          end={endSlot()}
        />
      );
    }
    // No consumer override - use preset or defaults
    const effectiveStartSlot = isMobile
      ? (config.mobile?.header?.start ??
        config.header?.start ??
        DEFAULT_SLOTS.header.start)
      : (config.header?.start ?? DEFAULT_SLOTS.header.start);
    const effectiveCenterSlot = isMobile
      ? (config.mobile?.header?.center ??
        config.header?.center ??
        DEFAULT_SLOTS.header.center)
      : (config.header?.center ?? DEFAULT_SLOTS.header.center);
    const effectiveEndSlot = isMobile
      ? (config.mobile?.header?.end ??
        config.header?.end ??
        DEFAULT_SLOTS.header.end)
      : (config.header?.end ?? DEFAULT_SLOTS.header.end);
    return (
      <DnDevHeader
        start={effectiveStartSlot()}
        center={effectiveCenterSlot()}
        end={effectiveEndSlot()}
      />
    );
  }, [frameHeader, layout?.header, layout?.mobile?.header, config, isMobile]);

  // Resolve sidebar with consumer overrides
  const resolvedSidebar = useMemo(() => {
    // Function = custom mode: consumer owns zone visuals, DnDevSidebar wraps with resize behavior
    if (typeof layout?.sidebar === 'function') {
      return (
        <DnDevSidebar>
          <layout.sidebar />
        </DnDevSidebar>
      );
    }
    if (typeof config.sidebar === 'function') {
      return <DnDevSidebar>{config.sidebar()}</DnDevSidebar>;
    }
    if (layout?.sidebar && typeof layout.sidebar === 'object') {
      // If consumer provides a function (including () => null), use it; otherwise fall back
      const topSlot =
        layout.sidebar.top !== undefined
          ? layout.sidebar.top
          : (config.sidebar?.top ?? DEFAULT_SLOTS.sidebar.top);
      const contentSlot =
        layout.sidebar.content !== undefined
          ? layout.sidebar.content
          : (config.sidebar?.content ?? DEFAULT_SLOTS.sidebar.content);
      const bottomSlot =
        layout.sidebar.bottom !== undefined
          ? layout.sidebar.bottom
          : (config.sidebar?.bottom ?? DEFAULT_SLOTS.sidebar.bottom);
      return (
        <DnDevSidebar
          top={topSlot()}
          content={contentSlot()}
          bottom={bottomSlot()}
          defaultWidth={
            config.sidebar?.defaultWidth ?? DEFAULT_SLOTS.sidebar.defaultWidth
          }
          minWidth={config.sidebar?.minWidth ?? DEFAULT_SLOTS.sidebar.minWidth}
          maxWidth={config.sidebar?.maxWidth ?? DEFAULT_SLOTS.sidebar.maxWidth}
        />
      );
    }
    // No consumer override - use preset or defaults
    const topSlot = config.sidebar?.top ?? DEFAULT_SLOTS.sidebar.top;
    const contentSlot =
      config.sidebar?.content ?? DEFAULT_SLOTS.sidebar.content;
    const bottomSlot = config.sidebar?.bottom ?? DEFAULT_SLOTS.sidebar.bottom;
    return (
      <DnDevSidebar
        top={topSlot()}
        content={contentSlot()}
        bottom={bottomSlot()}
        defaultWidth={
          config.sidebar?.defaultWidth ?? DEFAULT_SLOTS.sidebar.defaultWidth
        }
        minWidth={config.sidebar?.minWidth ?? DEFAULT_SLOTS.sidebar.minWidth}
        maxWidth={config.sidebar?.maxWidth ?? DEFAULT_SLOTS.sidebar.maxWidth}
      />
    );
  }, [layout?.sidebar, config.sidebar]);

  // Resolve footer with consumer overrides
  const frameFooter = frame?.footer;
  const resolvedFooter = useMemo(() => {
    // Server frame (Next): content rendered on the server, the zone wraps it (custom mode)
    if (frameFooter !== undefined) {
      return <DnDevFooter>{frameFooter}</DnDevFooter>;
    }
    // Function = custom mode: consumer owns zone visuals, DnDevFooter wraps with structural behavior
    if (layout?.footer) {
      return (
        <DnDevFooter>
          <layout.footer />
        </DnDevFooter>
      );
    }
    if (config.footer === null) {
      return null;
    }
    if (typeof config.footer === 'function') {
      return <DnDevFooter>{config.footer()}</DnDevFooter>;
    }
    return <DnDevFooter app={app} />;
  }, [frameFooter, layout?.footer, config.footer, app]);

  // The footer row at the bottom of the screen (not inside main) publishes its height, so a
  // bottom Floating control sits above it (`--footer-row-height`, like `--action-bar-height`)
  useFixedFooterHeight(layoutRef, !footerInline, resolvedFooter);

  // Resolve mergedbar with consumer overrides
  const resolvedMergedBar = useMemo(() => {
    if (!config.mobile?.mergedBar) return null;
    if (typeof layout?.mergedbar === 'function') {
      return <layout.mergedbar />;
    }
    const mergedBarConfig = config.mobile.mergedBar;
    // Narrow zone configs: function zones don't provide slots for mergedBar fallback
    const headerSlots =
      typeof config.header === 'object' ? config.header : undefined;
    const sidebarSlots =
      typeof config.sidebar === 'object' ? config.sidebar : undefined;
    // Consumer sidebar/mobile.sidebar overrides propagate to mergedBar when not explicitly overridden
    const layoutSidebarSlots =
      layout?.sidebar && typeof layout.sidebar === 'object'
        ? layout.sidebar
        : undefined;
    const layoutMobileSidebarSlots = layout?.mobile?.sidebar;
    if (layout?.mergedbar && typeof layout.mergedbar === 'object') {
      // If consumer provides a function (including () => null), use it; otherwise fall back
      const triggerSlot =
        layout.mergedbar.trigger !== undefined
          ? layout.mergedbar.trigger
          : (mergedBarConfig.trigger ??
            headerSlots?.start ??
            DEFAULT_SLOTS.header.start);
      const topSlot =
        layout.mergedbar.top !== undefined
          ? layout.mergedbar.top
          : (layoutMobileSidebarSlots?.top ??
            layoutSidebarSlots?.top ??
            mergedBarConfig.top ??
            DEFAULT_SLOTS.mobile.mergedBar.top);
      const contentSlot =
        layout.mergedbar.content !== undefined
          ? layout.mergedbar.content
          : (layoutMobileSidebarSlots?.content ??
            layoutSidebarSlots?.content ??
            mergedBarConfig.content ??
            sidebarSlots?.content ??
            DEFAULT_SLOTS.sidebar.content);
      const bottomSlot =
        layout.mergedbar.bottom !== undefined
          ? layout.mergedbar.bottom
          : (layoutMobileSidebarSlots?.bottom ??
            layoutSidebarSlots?.bottom ??
            mergedBarConfig.bottom ??
            sidebarSlots?.bottom ??
            DEFAULT_SLOTS.sidebar.bottom);
      return (
        <DnDevMergedBar
          position={mergedBarConfig.position}
          height={mergedBarConfig.height}
          trigger={triggerSlot()}
          top={topSlot()}
          content={contentSlot()}
          bottom={bottomSlot()}
        />
      );
    }
    // No consumer override - use preset or defaults
    const triggerSlot =
      mergedBarConfig.trigger ??
      headerSlots?.start ??
      DEFAULT_SLOTS.header.start;
    const topSlot =
      layoutMobileSidebarSlots?.top ??
      layoutSidebarSlots?.top ??
      mergedBarConfig.top ??
      DEFAULT_SLOTS.mobile.mergedBar.top;
    const contentSlot =
      layoutMobileSidebarSlots?.content ??
      layoutSidebarSlots?.content ??
      mergedBarConfig.content ??
      sidebarSlots?.content ??
      DEFAULT_SLOTS.sidebar.content;
    const bottomSlot =
      layoutMobileSidebarSlots?.bottom ??
      layoutSidebarSlots?.bottom ??
      mergedBarConfig.bottom ??
      sidebarSlots?.bottom ??
      DEFAULT_SLOTS.sidebar.bottom;
    return (
      <DnDevMergedBar
        position={mergedBarConfig.position}
        height={mergedBarConfig.height}
        trigger={triggerSlot()}
        top={topSlot()}
        content={contentSlot()}
        bottom={bottomSlot()}
      />
    );
  }, [layout?.mergedbar, layout?.sidebar, layout?.mobile?.sidebar, config]);

  // Keyboard scrolling: <main> is the page's only scroll container, so PageUp / PageDown /
  // Space scroll it only while focus is inside it. Focus it once, when the layout mounts
  // (hydration on Next, first render after the stores are ready on Vite), and only while
  // nothing has focus: the user may already be in a field or an overlay of the server HTML.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const active = document.activeElement;
    if (active === null || active === document.body) main.focus({ preventScroll: true });
  }, []);

  // In-app navigation in progress (navigation store, started by useNavigate, Next links and
  // the language switch): the current page stays, main is aria-busy and the trickle progress
  // bar shows under the header (after --dur-fast, so instant navigations show nothing), until
  // the next page has its code and its first reads (NavigationHold).
  // A change of the rendered route (path or language) ends it; the bar then completes and
  // fades out before it is removed (useNavigationProgress).
  const navigating = useNavigationStore((state) => state.navigating);
  const endNavigation = useNavigationStore((state) => state.endNavigation);
  // The same change also tells back navigations whether the previous history entry is a
  // page of this app (useBack: native back, or its fallback after a direct landing).
  const recordRoute = useNavigationStore((state) => state.recordRoute);
  useEffect(() => {
    endNavigation();
    recordRoute(`${language}:${pathname}`);
  }, [pathname, language, endNavigation, recordRoute]);
  const { progress: navigationProgress, onFaded: onNavigationProgressFaded } =
    useNavigationProgress(navigating);

  // Apply routing animation data attribute (useLayoutEffect = before paint)
  useLayoutEffect(() => {
    if (!isClient() || !mainRef.current) return;

    const routingAnimation =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--routing-animation')
        .trim() || 'none';

    mainRef.current.setAttribute('data-routing-animation', routingAnimation);
  }, [pathname]);

  // The app's density (appConfig.density) replaces its preset's default; a page whose
  // route sets its own preset keeps that preset's density.
  const effectiveDensity = effectivePreset
    ? (!routePresetOverride && configDensity) ||
      LAYOUT_DENSITY_DEFAULTS[effectivePreset] ||
      DENSITY.STANDARD
    : undefined;

  // Mirror the preset onto <html>. Client-only by nature (documentElement is not
  // ours to render), so it lands after hydration — which is why the attributes
  // are rendered on the wrapper below. Kept because a few app or framework rules
  // are scoped to :root[data-layout=...]. Density is not mirrored: the density
  // tokens are declared on <html> from the wrapper's attribute (variables.css),
  // and a [data-density] on <html> would match the nested-density rules there.
  useLayoutEffect(() => {
    if (!isClient() || !effectivePreset) return;

    const updateDOM = () => {
      document.documentElement.setAttribute('data-layout', effectivePreset);
    };

    startTransition(updateDOM);
  }, [effectivePreset]);

  return (
    // data-layout / data-density are rendered here, in the server HTML, not only
    // pushed onto <html> by the effect above (client-only, after hydration):
    // - a preset hides its chrome through CSS scoped to the wrapper
    //   (`[data-layout='plain'] header[role='banner'] { display: none }`);
    // - the layout and density tokens are declared on <html> from these
    //   attributes (`:root:has(.dndev-layout[data-density='standard'])`), never
    //   on the wrapper itself, so the app's :root overrides in themes.css still
    //   win. Both resolve on the first paint, with or without JavaScript.
    <div
      ref={layoutRef}
      className={cn('dndev-layout', className)}
      data-layout={effectivePreset || undefined}
      data-density={effectiveDensity}
      data-footer-inline={footerInline || undefined}
      data-has-mergedbar={resolvedMergedBar ? '' : undefined}
    >
      {/* Header zone - CSS hides on mobile for mergedBar presets */}
      {resolvedHeader}

      {/* Main's scrollbar gutter beside the header: reserves the same width as main's
          gutter, so the header (and a grid-row footer) end where main's content ends
          (layout-variables.css `.dndev-scroll-gutter`) */}
      <div className="dndev-scroll-gutter" aria-hidden="true" />

      {/* Sidebar zone - CSS hides on mobile or when width is 0 */}
      {resolvedSidebar}

      {/* Main content zone */}
      <main
        ref={mainRef}
        role="main"
        className="main"
        tabIndex={-1}
        aria-busy={navigating || undefined}
      >
        {/* The announcement slot: first in main, directly under the header. No wrapper:
            an empty slot leaves nothing in the page. */}
        {layout?.announcement?.()}

        {breadcrumbs !== 'never' && !routeHideBreadcrumbs && (
          <div className="breadcrumbs-container">
            <Breadcrumbs
              variant={breadcrumbs === 'always' ? 'default' : 'smart'}
            />
          </div>
        )}

        {debugEnabled && (
          <Suspense fallback={null}>
            <DebugTools />
          </Suspense>
        )}

        {/* The page slot: fills main above the footer wherever it sits among main's
            children (a streaming Suspense boundary can leave a <template> first). */}
        <div className="dndev-page">
          {layout?.wrapper ? layout.wrapper({ children: content }) : content}
        </div>
        {footerInline && resolvedFooter}
      </main>

      {navigationProgress && (
        <Progress
          key={navigationProgress.run}
          className="dndev-navigation-progress"
          variant="accent"
          aria-hidden="true"
          data-finishing={navigationProgress.finishing || undefined}
          onTransitionEnd={onNavigationProgressFaded}
          onTransitionCancel={onNavigationProgressFaded}
        />
      )}

      {/* Footer in grid zone when not inline */}
      {!footerInline && resolvedFooter}

      {/* MergedBar zone - CSS shows on mobile only */}
      {resolvedMergedBar}

      <GoToWrapper />

      {/* Last: the page above has rendered and started its reads */}
      <NavigationHold route={pathname} />
    </div>
  );
};
