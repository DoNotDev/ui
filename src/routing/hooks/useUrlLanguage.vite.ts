'use client';
// packages/ui/src/routing/hooks/useUrlLanguage.vite.ts

/**
 * @fileoverview Vite language of the URL
 * @description Vite is one URL per page: the language lives in the language store
 * (client-side), never in the URL. The URL is the default language's page (the one the
 * build prerenders), and app paths are their own `href`s. Same API as the Next hooks,
 * which carry the language prefix.
 *
 * @version 0.2.0
 * @since 0.2.3
 * @author AMBROISE PARK Consulting
 */

import { getLanguageRouting } from '@donotdev/core';

/**
 * Language of the current URL: on Vite, always the default language (URLs carry none).
 * The language the visitor reads is the language store's (`useLanguageSelector`).
 *
 * @returns Language code
 *
 * @version 0.2.0
 * @since 0.2.3
 * @author AMBROISE PARK Consulting
 */
export function useUrlLanguage(): string {
  return getLanguageRouting().defaultLanguage;
}

/**
 * Localize app paths for `href`s built outside `<Link>`: on Vite, the path unchanged
 * (one URL per page).
 *
 * @returns `(path) => path`
 *
 * @version 0.2.0
 * @since 0.2.3
 * @author AMBROISE PARK Consulting
 */
export function useLocalizedPath(): (path: string) => string {
  return localizeNothing;
}

/** Vite URLs carry no language: the app path is the URL. */
function localizeNothing(path: string): string {
  return path;
}
