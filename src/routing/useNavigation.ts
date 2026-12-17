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

import { useMemo, useSyncExternalStore } from 'react';

import type { NavigationRoute } from '@donotdev/core';
import {
  filterNavigationRoutes,
  getNavigationRoutesSnapshot,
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
  const user = useAuthSafe('user');
  const can = useAuthSafe('can');
  const authenticated = !!user;
  const role = user?.role || USER_ROLES.GUEST;
  // The app's routes from the first render on, server included: the store's once
  // initialized, else the build-time route mapping's (same array). Never live getters.
  const allRoutes = useSyncExternalStore(
    useNavigationStore.subscribe,
    getNavigationRoutesSnapshot,
    getNavigationRoutesSnapshot
  );

  return useMemo(
    () =>
      filterNavigationRoutes(allRoutes, { authenticated, role }).filter(
        (route) => {
          if (typeof route.auth !== 'object') return true;
          const { tier, validate } = route.auth;
          return !tier && !validate ? true : can.navigate({ tier, validate });
        }
      ),
    [allRoutes, authenticated, role, can]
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
  // Labels read each route's `<namespace>:title`: their namespaces load here (lazy page
  // namespaces of a build are not loaded until asked for; without them a label falls
  // back to the file-derived English name, e.g. on the 404 page or in a menu)
  const namespaces = useMemo(() => routeNamespaces(routes), [routes]);
  const { t, language } = useTranslation(namespaces);

  return useMemo(() => {
    return routes
      .map((route) => ({
        ...route,
        label: routeLabel(route, t),
        isActive: isRouteActive(route.path, pathname),
        hasChildren: false,
        children: undefined,
      }))
      // Alphabetical by label, in the UI language: the same order on the server render
      // and the client (the runtime's default locale differs between them)
      .sort((a, b) =>
        a.label.localeCompare(b.label, language, { sensitivity: 'base' })
      );
  }, [routes, pathname, t, language]);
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
 * Determines if a route path is currently active
 */
function isRouteActive(routePath: string, currentPath: string): boolean {
  // Exact match for root path to prevent false positives
  if (routePath === '/') {
    return currentPath === '/';
  }

  // Exact match first
  if (currentPath === routePath) {
    return true;
  }

  // Prefix match for nested routes, but ensure it's followed by a separator
  return currentPath.startsWith(routePath + '/');
}
