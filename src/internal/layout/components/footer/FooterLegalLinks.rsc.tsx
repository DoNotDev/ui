// packages/ui/src/internal/layout/components/footer/FooterLegalLinks.rsc.tsx

/**
 * @fileoverview FooterLegalLinks, server version
 * @description `FooterLegalLinks` of `@donotdev/ui/rsc` (React Server Components): the
 * same links as the client component (`FooterLegalLinks.tsx`), labels translated on
 * the server in the request language (`@donotdev/core/rsc`). The layout and the
 * labels never hydrate; the router `Link` (and the button's tooltip) are islands, and
 * the `#cookie-settings` link sits in the `CookieNoticeGate` island (the notice
 * decision is client state). A server component has no app-config context: the app
 * passes `app`. Reachable only from `src/rsc.ts`.
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */

import { Button, BUTTON_VARIANT, Stack } from '@donotdev/components/rsc';
import { maybeTranslate } from '@donotdev/core';
import type { AppMetadata } from '@donotdev/core';
import { useTranslation } from '@donotdev/core/rsc';

import { CookieNoticeGate } from '../../../../components/cookie-consent/CookieNoticeGate';
import { Link } from '../../../../routing/Link';
import { FooterBranding } from './FooterBranding.rsc';
import type { FooterLegalLinksProps } from './FooterLegalLinks';
import { COOKIE_SETTINGS_PATH, FOOTER_LINKS_STYLE } from './footerShared';
import { getLegalLinks } from './useLegalLinks';

/** Props of the server {@link FooterLegalLinks}: the client props, `app` required. */
export interface FooterLegalLinksServerProps extends FooterLegalLinksProps {
  /**
   * `appConfig.app` (required: a server component has no config context; `undefined`
   * reads as the client component does without config): `footer.legalLinks`
   * (framework defaults when unset; `footer: null` or `legalLinks: null` hide them)
   */
  app: AppMetadata | undefined;
}

/**
 * Legal links + framework branding, server output (see the client
 * `FooterLegalLinks` for the layout props).
 *
 * @throws When no request language is set (`setRequestLanguage`, done by the generated layouts)
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */
export function FooterLegalLinks({
  app,
  direction = 'column',
  gap = 'tight',
  align = 'stretch',
  wrap = 'nowrap',
}: FooterLegalLinksServerProps) {
  const { t } = useTranslation('dndev');
  // Every link, the cookie-settings one included: the island decides on that one
  const links = getLegalLinks(app?.footer, true);

  if (links.length === 0) return null;

  const group = (
    // As wide as its links (fit): beside other footer content in a wrapping row, the
    // group moves to its own line only when the row is too narrow.
    <Stack
      direction={direction}
      wrap={wrap}
      gap={gap}
      align={align}
      width="fit"
      style={FOOTER_LINKS_STYLE}
    >
      {links.map((link) => {
        const button = (
          <Button
            key={link.path}
            variant={BUTTON_VARIANT.LINK}
            render={({ children, ...props }) => (
              <Link path={link.path} {...props}>
                {children}
              </Link>
            )}
          >
            {maybeTranslate(t, link.label)}
          </Button>
        );
        return link.path === COOKIE_SETTINGS_PATH ? (
          <CookieNoticeGate key={link.path}>{button}</CookieNoticeGate>
        ) : (
          button
        );
      })}
      <FooterBranding />
    </Stack>
  );

  // The client component renders nothing when its only link is the cookie-settings
  // one and the app has no cookie notice: same here
  return links.every((link) => link.path === COOKIE_SETTINGS_PATH) ? (
    <CookieNoticeGate>{group}</CookieNoticeGate>
  ) : (
    group
  );
}

export default FooterLegalLinks;
