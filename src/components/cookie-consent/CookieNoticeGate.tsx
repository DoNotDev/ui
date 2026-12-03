'use client';
// packages/ui/src/components/cookie-consent/CookieNoticeGate.tsx

/**
 * @fileoverview Cookie notice gate (island)
 * @description Renders its children only when the app shows a cookie notice
 * ({@link useCookieNoticeRequired}). The decision reads the app config and the
 * detected features, client state a server component cannot reach, so the server
 * footer (`FooterLegalLinks` in `@donotdev/ui/rsc`) wraps its `#cookie-settings`
 * link in this island; the link itself stays server output passed as children.
 * Same result in the server render and the hydration pass (config only).
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */

import type { ReactNode } from 'react';

import { useCookieNoticeRequired } from './useCookieNoticeRequired';

/** Props of {@link CookieNoticeGate}. */
export interface CookieNoticeGateProps {
  /** Shown only when the app has a cookie notice */
  children: ReactNode;
}

/**
 * Children when the app has a cookie notice, else nothing.
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */
export function CookieNoticeGate({ children }: CookieNoticeGateProps) {
  return useCookieNoticeRequired() ? children : null;
}
