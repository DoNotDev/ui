'use client';
// packages/ui/src/internal/layout/components/footer/FooterBranding.tsx

/**
 * @fileoverview FooterBranding Component
 * @description "Links to DoNotDev.com in the footers of generated apps.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { ExternalLink } from 'lucide-react';

import { getPlatformEnvVar } from '@donotdev/core';

import {
  FOOTER_BRANDING_ICON_STYLE,
  FOOTER_BRANDING_STYLE,
  getFooterBranding,
} from './footerShared';

export interface FooterBrandingProps {
  /** Additional CSS classes */
  className?: string;
}

/**
 * FooterBranding - Framework branding link (power move)
 *
 * Shows AMBROISE-PARK for framework's own site (donotdev.com),
 * otherwise shows DoNotDev for consumer apps.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */
export const FooterBranding: React.ComponentType<FooterBrandingProps> = ({
  className,
}) => {
  const { href, label } = getFooterBranding(getPlatformEnvVar('APP_URL'));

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
};

export default FooterBranding;
