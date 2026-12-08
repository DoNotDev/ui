// packages/ui/src/internal/layout/components/footer/useLegalLinks.ts

import type { AppMetadata } from '@donotdev/core';

import { COOKIE_SETTINGS_PATH } from './footerShared';

export interface FooterLegalLink {
  path: string;
  label: string;
}

const DEFAULT_LINKS: FooterLegalLink[] = [
  { path: COOKIE_SETTINGS_PATH, label: 'footer.legal.cookieSettings' },
  { label: 'footer.legal.privacyPolicy', path: '/privacy' },
  { label: 'footer.legal.termsOfService', path: '/terms' },
];

/**
 * Returns the configured legal links for the footer.
 * Handles the logic: `footer: null` or `legalLinks: null` = hide, undefined = defaults,
 * array = custom.
 * The `#cookie-settings` link is dropped when the app has no cookie notice
 * (`cookieNoticeRequired: false`, see `useCookieNoticeRequired`): nothing to configure.
 *
 * @remarks Not a hook — no React state or effects. Named with `get` prefix.
 */
export const getLegalLinks = (
  footerConfig: AppMetadata['footer'],
  cookieNoticeRequired = true
): FooterLegalLink[] => {
  // No footer at all, or links explicitly null: hidden (also in presets that show them in the sidebar)
  if (footerConfig === null || footerConfig?.legalLinks === null) {
    return [];
  }

  // Use configured links or defaults
  const links = footerConfig?.legalLinks ?? DEFAULT_LINKS;
  return cookieNoticeRequired
    ? links
    : links.filter((link) => link.path !== COOKIE_SETTINGS_PATH);
};
