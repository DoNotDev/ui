// packages/ui/src/internal/layout/components/footer/FooterCopyright.rsc.tsx

/**
 * @fileoverview FooterCopyright, server version
 * @description `FooterCopyright` of `@donotdev/ui/rsc` (React Server Components): the
 * same notice as the client component (`FooterCopyright.tsx`), translated on the
 * server in the request language (`@donotdev/core/rsc`), never hydrated. A server
 * component has no app-config context: the app passes `app`. Reachable only from
 * `src/rsc.ts`.
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */

import { cn } from '@donotdev/components/rsc';
import type { AppMetadata } from '@donotdev/core';
import { useTranslation } from '@donotdev/core/rsc';

import type { FooterCopyrightProps } from './FooterCopyright';
import { FOOTER_COPYRIGHT_STYLE } from './footerShared';

/** Props of the server {@link FooterCopyright}: the client props plus the app metadata. */
export interface FooterCopyrightServerProps extends FooterCopyrightProps {
  /**
   * `appConfig.app` (required: a server component has no config context; `undefined`
   * reads as the client component does without `app`): name (unless `appName`),
   * `footer: null` renders nothing
   */
  app: AppMetadata | undefined;
}

/**
 * Copyright notice ("© year app. All rights reserved."), server output. Renders nothing
 * when the app has no footer (`app.footer: null`), as the client component.
 *
 * @throws When no request language is set (`setRequestLanguage`, done by the generated layouts)
 *
 * @version 0.1.0
 * @since 0.3.13
 * @author AMBROISE PARK Consulting
 */
export function FooterCopyright({
  app,
  appName,
  year = new Date().getFullYear(),
  className,
}: FooterCopyrightServerProps) {
  const { t } = useTranslation('dndev');
  const resolvedAppName = appName || app?.name || 'App';

  if (app?.footer === null) return null;

  return (
    <span className={cn(className)} style={FOOTER_COPYRIGHT_STYLE}>
      © {year} {resolvedAppName}. {t('footer.legal.allRightsReserved')}
    </span>
  );
}

export default FooterCopyright;
