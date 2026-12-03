// packages/ui/src/internal/layout/components/footer/footerShared.ts

/**
 * @fileoverview Footer pieces: shared values
 * @description Styles and data rules shared by the client footer pieces
 * (`FooterCopyright`, `FooterLegalLinks`, `FooterBranding`, root barrel) and their
 * server versions (`*.rsc.tsx`, `@donotdev/ui/rsc`), so both render the same HTML.
 * No directive, no component import: loads in every graph.
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */

/** Path of the legal link that opens the cookie settings (shown only with a cookie notice). */
export const COOKIE_SETTINGS_PATH = '#cookie-settings';

/** Copyright text: muted, footer size, never shrinks. */
export const FOOTER_COPYRIGHT_STYLE = {
  flexShrink: 0,
  color: 'var(--muted-foreground)',
  fontSize: 'var(--font-size-xs)',
} as const;

/** Footer text size, inherited by the links (the `link` variant takes its text's size). */
export const FOOTER_LINKS_STYLE = { fontSize: 'var(--font-size-xs)' } as const;

/** Branding link: label then the external-link mark. */
export const FOOTER_BRANDING_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--gap-sm)',
  fontSize: 'var(--font-size-xs)',
} as const;

/** External-link mark of the branding link. */
export const FOOTER_BRANDING_ICON_STYLE = { width: '12px', height: '12px' } as const;

/**
 * Branding link target and label: AMBROISE-PARK on the framework's own site
 * (donotdev.com), DoNotDev in consumer apps.
 *
 * @param appUrl - The app's public URL (`APP_URL` env var)
 * @returns `{ href, label }`
 */
export function getFooterBranding(appUrl: string | undefined): {
  href: string;
  label: string;
} {
  return appUrl === 'https://donotdev.com'
    ? { href: 'https://www.ambroise-park.com', label: 'AMBROISE-PARK' }
    : { href: 'https://donotdev.com', label: 'DoNotDev' };
}
