// packages/ui/src/internal/layout/components/footer/FooterBranding.rsc.tsx

/**
 * @fileoverview FooterBranding, server version
 * @description `FooterBranding` of `@donotdev/ui/rsc` (React Server Components): the
 * same link as the client component (`FooterBranding.tsx`), rendered on the server,
 * never hydrated. Reachable only from `src/rsc.ts`.
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */

import { ExternalLink } from 'lucide-react';

import type { FooterBrandingProps } from './FooterBranding';
import {
  FOOTER_BRANDING_ICON_STYLE,
  FOOTER_BRANDING_STYLE,
  getFooterBranding,
} from './footerShared';

/**
 * Framework branding link (DoNotDev; AMBROISE-PARK on donotdev.com), server output.
 * The app URL is the server's `NEXT_PUBLIC_APP_URL` (the client reads the same variable).
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */
export function FooterBranding({ className }: FooterBrandingProps) {
  const { href, label } = getFooterBranding(process.env.NEXT_PUBLIC_APP_URL);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={FOOTER_BRANDING_STYLE}
    >
      {label}
      <ExternalLink style={FOOTER_BRANDING_ICON_STYLE} aria-hidden="true" />
    </a>
  );
}

export default FooterBranding;
