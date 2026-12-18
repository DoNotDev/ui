'use client';
// packages/ui/src/components/layout/components/Announcement.tsx

/**
 * @fileoverview Announcement component
 * @description Site-wide messages (a shipping pause, a sale, a maintenance window) floating
 * under the header, each one dismissible by the visitor and kept one tap away once dismissed.
 *
 * @version 0.1.0
 * @since 0.5.1
 * @author AMBROISE PARK Consulting
 */

import { Megaphone, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

import { BUTTON_VARIANT, Button, cn, getVariantDataAttrs } from '@donotdev/components';
import type { FloatingVariant } from '@donotdev/components';
import { useIsClient, useLayout, useThemeStore, useTranslation } from '@donotdev/core';

/** One message of an {@link Announcement}. */
export interface AnnouncementItem {
  /**
   * Stable id. A dismissed id stays dismissed in this browser: give a changed message a new
   * id (for instance the record id with its update time) to show it open again.
   */
  id: string;
  /** The message, composed by the app (Text, Link...). */
  message: ReactNode;
  /**
   * Leading icon, decorative. Takes the card's text colour. It is also the face of the
   * button that shows a dismissed message again (a megaphone without it).
   */
  icon?: ReactNode;
  /**
   * Colour of the card and of its show-again button: a floating surface's variant (`accent`
   * for a message that must stand out).
   * @default 'default'
   */
  variant?: FloatingVariant;
}

/** Props for Announcement. */
export interface AnnouncementProps {
  /** The messages, first on top. */
  items: readonly AnnouncementItem[];
  /** Additional CSS classes for the region. */
  className?: string;
}

/**
 * Site-wide messages under the header: a centred column of floating cards (the floating
 * surface, coloured per card by `variant`), each with its dismiss button. A dismissed
 * message shrinks to a small round button showing its icon, at the end of the column;
 * pressing it opens the message again. It takes no space: the page lays out the same with
 * or without it, and the cards float over the top of the page (a long message on a narrow
 * screen covers the first lines until dismissed). Layer `--z-header` inside the page; the
 * layout's navigation progress bar, on the header's bottom edge, stays above it. Scrolls
 * with the page. No motion.
 *
 * Mount it in the layout's `announcement` slot, so it is under the header on every page.
 * Which messages exist, who sees them and when is the app's: pass the items to show.
 *
 * Dismissal: the theme store's `dismissedAnnouncements` (persisted in this browser with the
 * theme preference, the last 50 ids). An app with its own look reads and writes the same
 * state: `useLayout('dismissedAnnouncements')`, `dismissAnnouncement(id)`,
 * `restoreAnnouncement(id)`.
 *
 * SSR: renders nothing on the server and on the hydration render (what this visitor
 * dismissed is only known in the browser), then shows right after hydration. It takes no
 * space, so its arrival shifts no layout (no CLS), and a dismissed message never flashes
 * open.
 *
 * Accessibility: a region named by the `dndev` key `announcement.label`; the dismiss and
 * show-again buttons are named by `announcement.dismiss` / `announcement.show`. Focus
 * follows the message: dismissing moves it to the show-again button, showing again moves it
 * to the dismiss button. Icons are decorative.
 *
 * @component
 * @example
 * ```tsx
 * <AppProviders
 *   layout={{
 *     announcement: () => (
 *       <Announcement
 *         items={notices.map((notice) => ({
 *           id: notice.id,
 *           variant: 'accent',
 *           icon: <TreePine size={20} />,
 *           message: <Text>{t(`notices.${notice.reason}`)}</Text>,
 *         }))}
 *       />
 *     ),
 *   }}
 * />
 * ```
 */
function Announcement({ items, className }: AnnouncementProps) {
  const { t } = useTranslation('dndev');
  const isClient = useIsClient();
  const dismissedIds = useLayout('dismissedAnnouncements');
  const regionRef = useRef<HTMLDivElement>(null);
  /** The message whose button takes the focus once its other form is rendered. */
  const focusId = useRef<string | null>(null);

  useEffect(() => {
    if (focusId.current === null) return;
    const id = focusId.current;
    focusId.current = null;
    for (const node of regionRef.current?.querySelectorAll('[data-announcement]') ?? []) {
      if (node.getAttribute('data-announcement') === id) node.querySelector('button')?.focus();
    }
  }, [dismissedIds]);

  if (!isClient || items.length === 0) return null;

  const dismissed = new Set(dismissedIds);
  const open = items.filter((item) => !dismissed.has(item.id));
  const closed = items.filter((item) => dismissed.has(item.id));
  const toggle = (id: string, action: 'dismissAnnouncement' | 'restoreAnnouncement') => {
    focusId.current = id;
    useThemeStore.getState()[action](id);
  };

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label={t('announcement.label')}
      className={cn('dndev-announcement', className)}
    >
      <div className="dndev-announcement-list">
        {open.map((item) => (
          <div
            key={item.id}
            data-announcement={item.id}
            className="dndev-floating dndev-announcement-item"
            {...getVariantDataAttrs({ variant: item.variant })}
          >
            {item.icon ? (
              <span className="dndev-announcement-icon" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <div className="dndev-announcement-message">{item.message}</div>
            <Button
              variant={BUTTON_VARIANT.GHOST}
              display="compact"
              icon={X}
              aria-label={t('announcement.dismiss')}
              className="dndev-announcement-dismiss"
              onClick={() => toggle(item.id, 'dismissAnnouncement')}
            />
          </div>
        ))}
        {closed.length > 0 ? (
          <div className="dndev-announcement-closed">
            {closed.map((item) => (
              <div
                key={item.id}
                data-announcement={item.id}
                className="dndev-floating dndev-announcement-show"
                {...getVariantDataAttrs({ variant: item.variant })}
              >
                <Button
                  variant={BUTTON_VARIANT.GHOST}
                  display="compact"
                  icon={item.icon ?? Megaphone}
                  aria-label={t('announcement.show')}
                  onClick={() => toggle(item.id, 'restoreAnnouncement')}
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default Announcement;
