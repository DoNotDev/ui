'use client';
// packages/ui/src/routing/useNavigation.ts

/**
 * @fileoverview Navigation Hooks - Clean and Simple
 * @description Only 2 hooks: dumb navigation + smart auth-filtered navigation
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { useCallback, useMemo, useSyncExternalStore } from 'react';

import type { NavigationRoute } from '@donotdev/core';
import {
  filterNavigationRoutes,
  getNavigationRoutesSnapshot,
  getRoutes,
  recordNavigationRoutes,
  useNavigationStore,
  useTranslation,
} from '@donotdev/core';
import { USER_ROLES } from '@donotdev/core';
// Platform-specific hooks via conditional exports
import { useRoutePath } from '@donotdev/ui/routing/hooks';

import { useAuthSafe } from '../utils/useAuthSafe';

/**
 * Enhanced navigation item interface for UI components
 */
export interface NavigationItem extends NavigationRoute {
  /** Whether this item is currently active based on current route */
  isActive: boolean;
  /** Whether this item has child routes */
  hasChildren: boolean;
  /** Nested child navigation items */
  children?: NavigationItem[];
}

/**
 * The one rule for "which routes may this user navigate to", shared by
 * `useNavigationItems` and `useAccessibleNavigationRoutes`.
 *
 * 1. `filterNavigationRoutes` (core): menu visibility (`hideFromMenu`), sign-in and role.
 *    Signed out, or signed in without a role, is `USER_ROLES.GUEST`.
 * 2. `can.navigate` (the rule AuthGuard uses) for what core cannot read: PageMeta
 *    `auth.tier` and a hand-written route's `auth.validate`. Only those two keys are passed: sign-in and role
 *    are already decided in step 1 (`can.navigate` does not treat a signed-out visitor
 *    as the guest role, so passing `role` would hide guest pages).
 *
 * Without `@donotdev/auth`, `useAuthSafe('can')` is the degraded `can` (DEGRADED_AUTH_API):
 * tier-gated pages without `required` stay listed, nothing crashes.
 *
 * The routes come from `getNavigationRoutesSnapshot` (core): the build-time route mapping
 * until the navigation store is initialized, so the server render, the hydration pass and
 * the first client render already list them (navigation in the server HTML, no pop-in).
 *
 * @returns Routes the current user may navigate to, in discovery order
 * @internal
 */
export function useNavigableRoutes(): NavigationRoute[] {
  const navigable = useNavigableFilter();
  // The app's routes from the first render on, server included: the store's once
  // initialized, else the build-time route mapping's (same array). Never live getters.
  const allRoutes = useSyncExternalStore(
    useNavigationStore.subscribe,
    getNavigationRoutesSnapshot,
    getNavigationRoutesSnapshot
  );

  return useMemo(() => navigable(allRoutes), [allRoutes, navigable]);
}

/** The rule of {@link useNavigableRoutes}, for any list of routes (the record's pages too). */
function useNavigableFilter(): (routes: NavigationRoute[]) => NavigationRoute[] {
  const user = useAuthSafe('user');
  const can = useAuthSafe('can');
  const authenticated = !!user;
  const role = user?.role || USER_ROLES.GUEST;

  return useCallback(
    (routes: NavigationRoute[]) =>
      filterNavigationRoutes(routes, { authenticated, role }).filter((route) => {
        if (typeof route.auth !== 'object') return true;
        const { tier, validate } = route.auth;
        return !tier && !validate ? true : can.navigate({ tier, validate });
      }),
    [authenticated, role, can]
  );
}

/**
 * Smart navigation hook with auth filtering
 *
 * Use this for UI menus, sidebars, and navigation components that should
 * only show routes the user can access: menu visibility, sign-in and role
 * (`filterNavigationRoutes`), then the page's full access rule (`can.navigate`,
 * the one AuthGuard uses), which adds PageMeta `auth.tier` and a hand-written route's `auth.validate`.
 * Labels are each page's `<namespace>:title` in the UI language: the hook loads the
 * routes' page namespaces (a build loads them lazily), so menus and the 404 suggestions
 * never fall back to the file-derived English names.
 * The app's pages come first, then, on a record's page (`/clients/abc/...`), that record's
 * pages (`recordNavigationRoutes` in core: the `:param` pages under the same record, its
 * values filled in), each list by `menuOrder` (PageMeta) then by label. One item at most is active
 * ({@link activeNavigationPath}).
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 * @returns Array of navigation items filtered by auth state
 *
 * @example
 * ```tsx
 * function SidebarMenu() {
 *   const menuItems = useNavigationItems();
 *   return <nav>{menuItems.map(item => <MenuItem key={item.path} item={item} />)}</nav>;
 * }
 * ```
 */
export function useNavigationItems(): NavigationItem[] {
  const pathname = useRoutePath();
  const routes = useNavigableRoutes();
  const navigable = useNavigableFilter();
  // The open record's pages (`/clients/:id/...` on `/clients/abc/...`): same access rule
  const record = useMemo(
    () => navigable(recordNavigationRoutes(getRoutes(), pathname)),
    [navigable, pathname]
  );
  // Labels read each route's `<namespace>:title`: their namespaces load here (lazy page
  // namespaces of a build are not loaded until asked for; without them a label falls
  // back to the file-derived English name, e.g. on the 404 page or in a menu)
  const namespaces = useMemo(
    () => routeNamespaces([...routes, ...record]),
    [routes, record]
  );
  const { t, language } = useTranslation(namespaces);

  return useMemo(() => {
    // The pages that give a `menuOrder` first, lowest first; then alphabetical by label, in the UI
    // language: the same order on the server render and the client (the runtime's default locale
    // differs between them)
    const order = (item: NavigationItem) => item.meta?.menuOrder ?? Number.MAX_SAFE_INTEGER;
    const inMenuOrder = (a: NavigationItem, b: NavigationItem) =>
      order(a) - order(b) || a.label.localeCompare(b.label, language, { sensitivity: 'base' });
    const active = activeNavigationPath([...routes, ...record].map((route) => route.path), pathname);
    const item = (route: NavigationRoute): NavigationItem => ({
      ...route,
      label: routeLabel(route, t),
      isActive: route.path === active,
      hasChildren: false,
      children: undefined,
    });
    // The app's pages, then the open record's
    return [...routes.map(item).sort(inMenuOrder), ...record.map(item).sort(inMenuOrder)];
  }, [routes, record, pathname, t, language]);
}

/**
 * Resolves a single navigation item from the store by path.
 *
 * Returns `undefined` if the path is not registered or the user lacks access.
 * Use this to compose a standalone Button-style nav link without reaching for
 * a full NavigationMenu.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 *
 * @example
 * ```tsx
 * const route = useNavigationRoute('/pricing');
 * if (!route) return null;
 * return (
 *   <Button
 *     variant="ghost"
 *     display={DISPLAY.AUTO}
 *     icon={<Icon icon={route.icon} fallback={LinkIcon} />}
 *     render={({ children, ...props }) => (
 *       <Link path={route.path} {...props}>{children}</Link>
 *     )}
 *   >
 *     {route.label}
 *   </Button>
 * );
 * ```
 */
export function useNavigationRoute(path: string): NavigationItem | undefined {
  const items = useNavigationItems();
  return useMemo(() => items.find((item) => item.path === path), [items, path]);
}

// ===== HELPER FUNCTIONS =====

/**
 * Namespaces the routes' labels read ({@link routeLabel}): `dndev` first (the
 * `useTranslation()` default), then each route's page namespace once.
 */
function routeNamespaces(routes: readonly NavigationRoute[]): string[] {
  const namespaces = new Set<string>(['dndev']);
  for (const route of routes) {
    const namespace = route.meta?.namespace;
    if (typeof namespace === 'string' && namespace !== '') namespaces.add(namespace);
  }
  return [...namespaces];
}

/**
 * Navigation label of a route: the page's `<namespace>:title` (the PageMeta contract,
 * same key as the page `<title>`), else the label discovery derived from the file name.
 */
function routeLabel(
  route: NavigationRoute,
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  const namespace = route.meta?.namespace;
  if (typeof namespace !== 'string' || namespace === '') return route.label;
  return t(`${namespace}:title`, { defaultValue: route.label });
}

/**
 * The menu path of the current page, the one rule of every menu's active item: the deepest
 * path the URL equals or is nested under (segment boundary; `/` matches exactly only), so
 * one item at most is the current page (`/clients/abc` on `/clients/abc/texts` when
 * `/clients/abc/texts` is no menu path; `/clients/abc/texts` when it is).
 *
 * @param paths - The menu's paths
 * @param pathname - The current route path
 * @returns The active path, or null when the URL is under none
 * @internal
 */
export function activeNavigationPath(
  paths: readonly (string | undefined)[],
  pathname: string
): string | null {
  let active: string | null = null;
  for (const path of paths) {
    if (!path) continue;
    const matches =
      path === '/'
        ? pathname === '/'
        : pathname === path || pathname.startsWith(`${path}/`);
    if (matches && (active === null || path.length > active.length)) active = path;
  }
  return active;
}
