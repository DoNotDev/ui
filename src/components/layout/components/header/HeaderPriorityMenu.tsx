'use client';
// packages/ui/src/components/layout/components/header/HeaderPriorityMenu.tsx

/**
 * @fileoverview HeaderPriorityMenu component
 * @description Header controls in priority order: as many as fit stay in the row, the rest move
 * into a burger (Priority+ pattern), at every width.
 *
 * @version 0.1.1
 * @since 0.3.8
 * @author AMBROISE PARK Consulting
 */

import { Menu } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';

import { Button, BUTTON_VARIANT, Popover, Stack } from '@donotdev/components';
import { useTranslation } from '@donotdev/core';

import { endsInteraction } from './headerMenuPanel';

/** One header control of {@link HeaderPriorityMenu}, in priority order. */
export interface HeaderPriorityItem {
  /** Stable id (React key, and what keeps measures in sync when the items change). */
  key: string;
  /** The control, as shown in the row and in the burger panel. */
  node: ReactNode;
  /**
   * The item carries the accent dot (e.g. `<HeaderNavigation path="/brands" badge />` shows
   * it). While the item sits in the burger instead of the row, the burger button shows the same
   * dot and its accessible name says there is something new (`navigation.new`), so the mark is
   * not lost on a phone. The dot takes no width: the burger's measured width does not change.
   * Before the browser has measured (server HTML) any marked item puts the dot on the burger
   * (shown on phones only, by CSS), so a phone has it at first paint.
   *
   * @example
   * ```tsx
   * { key: 'brands', mark: hasNewBrand, node: <HeaderNavigation path="/brands" badge={hasNewBrand ? true : undefined} /> }
   * ```
   */
  mark?: boolean;
}

/** Props for the HeaderPriorityMenu component. */
export interface HeaderPriorityMenuProps {
  /** Always in the row, before the items (e.g. the cart). */
  pinned?: ReactNode;
  /** Controls in priority order: #1 stays in the row longest. */
  items: readonly HeaderPriorityItem[];
  /**
   * Always in the burger, after the items that moved there. Given, the burger is always shown;
   * without it, the burger shows only when an item has no room in the row (owner 2026-12-01:
   * no burger when everything fits). To keep a control in the row while there is room
   * (language, sign-out), make it the last items instead.
   */
  menu?: ReactNode;
  /**
   * Every item in the row as wide as the widest one, its control filling that width (owner
   * 2026-12-06). The fit then counts the widest width for each item. Before the browser has
   * measured (server HTML) the items keep their own width.
   * @default false
   */
  equalWidth?: boolean;
}

/** The whole control area: fills the header row's free space, controls at its end. */
const BAR: CSSProperties = {
  position: 'relative',
  minInlineSize: 0,
  blockSize: '100%',
  // Never clipped by the row it sits in (a row Stack hides its children's overflow): the last
  // control hangs past this box on purpose (HeaderMenu.css, -gap-sm) and was cut off (owner
  // 2026-12-02). The items row inside keeps its own clip for the measure.
  overflow: 'visible',
};

/** Measuring copy of the items: invisible, out of the flow, not focusable. */
const GHOST: CSSProperties = {
  position: 'absolute',
  insetBlockStart: 0,
  insetInlineStart: 0,
  visibility: 'hidden',
  pointerEvents: 'none',
};

/**
 * The row of items between `pinned` and the burger: it wraps and clips, so before the browser has
 * measured (server HTML, hydration pass) every item that has no room drops to a second line
 * outside the clipped box, the same longest run that the measure keeps. Each item is as tall as
 * the row, so line 1 fills it and line 2 is out of sight. As wide as its items (Stack
 * `width="fit"`), shrinking to the room left, never growing (`0 1 auto`): a wider row would push
 * `pinned` away from the items.
 */
const ITEMS_ROW: CSSProperties = {
  flex: '0 1 auto',
  minInlineSize: 0,
  blockSize: '100%',
  overflow: 'hidden',
  alignContent: 'flex-start',
};

/**
 * The space between controls belongs to the control after it, never to a container `gap`: a flex
 * gap is kept around an empty box, so on a phone the empty items row left two gaps between
 * `pinned` and the burger (owner 2026-12-12). An item in the row and the burger each bring their
 * own leading gap; an empty row brings nothing. The fit counts the same `--gap-sm` per item, read
 * from the measuring copy's `tight` gap.
 */
const LEADING_GAP = 'var(--gap-sm)';

const ITEM: CSSProperties = { blockSize: '100%', marginInlineStart: LEADING_GAP };

const BURGER: CSSProperties = { marginInlineStart: LEADING_GAP };

/**
 * `pinned` and the burger keep their own width, whatever the room: only the items row shrinks.
 * Before the browser has measured (server HTML, hydration pass) a phone row has no room for the
 * items, and a shrinking burger box (`rigid` only stops its children shrinking) squeezed to
 * 27 px while its 50 px button ran past the screen edge: no burger until hydration (owner
 * 2026-12-03, startup flash).
 */
const FIXED = 'none';

/**
 * Empty first item of the row: a flex line always keeps its first item, even when it does not
 * fit, so item #1 would stay half visible. The spacer takes that place and costs no width.
 */
const SPACER: CSSProperties = { flex: '0 0 0', blockSize: '100%' };

/**
 * HeaderPriorityMenu - header controls that move into a burger one by one (Priority+)
 *
 * The row is `pinned`, then `items` in priority order, then the burger:
 * [pinned] #1 #2 … [burger]. The row keeps the longest run from #1 that fits; as the width
 * shrinks, the last one in the row (next to the burger) moves into the burger first, so nothing
 * swaps or jumps; they come back in reverse order when there is room. `menu` always sits in the
 * burger, below the items that moved there, in the same order. Without `menu`, the burger only
 * shows when an item has no room: when every item fits, there is no burger. Unlike {@link HeaderMenu} (all
 * controls inline from 1024px, all in the burger below), this works at every width.
 *
 * Widths come from an invisible copy of the items (labels in full), measured with a
 * ResizeObserver, fractional (`getBoundingClientRect`) so the measure and the CSS wrap agree to
 * the pixel. The server cannot know the width: its HTML contains every item (links stay
 * crawlable) in a wrapping, clipped row, so the CSS alone already shows the items that fit and
 * hides the others: nothing jumps when the browser has measured and the rest move into the
 * burger. The panel is HeaderMenu's: labels in full, above the header, nested popups work.
 *
 * Place it as the last child of the header row; it takes the row's free space.
 *
 * @example
 * ```tsx
 * <HeaderPriorityMenu
 *   pinned={<CartButton />}
 *   items={[
 *     { key: 'orders', node: <Button icon={Package}>{t('orders')}</Button> },
 *     { key: 'catalogue', node: <Button icon={BookOpen}>{t('catalogue')}</Button> },
 *     { key: 'account', node: <AuthHeader /> },
 *   ]}
 *   menu={<LanguageSelector />}
 * />
 * ```
 */
export function HeaderPriorityMenu({
  pinned,
  items,
  menu,
  equalWidth = false,
}: HeaderPriorityMenuProps) {
  const { t } = useTranslation('dndev');
  const [open, setOpen] = useState(false);
  const keys = items.map((item) => item.key).join('|');
  // How many items, from #1, the row keeps (the server shows them all).
  const [shown, setShown] = useState(items.length);
  // Before the browser has measured (server HTML, hydration pass) the burger is always in the
  // HTML: on a phone it is needed, and CSS hides it from laptop width up (HeaderMenu.css), so
  // neither width jumps when the measure decides (owner 2026-12-01: the burger popped in on phone).
  const [measured, setMeasured] = useState(false);
  // equalWidth: the widest item's width (px), once measured.
  const [itemWidth, setItemWidth] = useState<number>();
  const barRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  // The burger's width, measured on an invisible copy: the real one is absent when not needed.
  const burgerGhostRef = useRef<HTMLDivElement>(null);
  const hasMenu = Boolean(menu);

  useLayoutEffect(() => {
    const bar = barRef.current;
    const ghost = ghostRef.current;
    const lead = pinnedRef.current;
    const burgerGhost = burgerGhostRef.current;
    if (!bar || !ghost || !lead || !burgerGhost) return;

    const fit = () => {
      // Each control's leading gap (LEADING_GAP): the measuring copy keeps it as its `tight` gap.
      const gap = parseFloat(getComputedStyle(ghost).columnGap) || 0;
      const base =
        bar.getBoundingClientRect().width -
        lead.getBoundingClientRect().width -
        gap;
      // Ghost children are the items in order, labels in full.
      const widths = Array.from(ghost.children)
        .filter((child): child is HTMLElement => child instanceof HTMLElement)
        .map((child) => child.getBoundingClientRect().width);
      const widest = Math.max(0, ...widths);
      if (equalWidth) setItemWidth(widest);
      const needs = widths.map((width) => (equalWidth ? widest : width) + gap);
      // No `menu` and every item fits: no burger, its room goes to the items.
      setMeasured(true);
      if (!hasMenu && needs.reduce((sum, need) => sum + need, 0) <= base) {
        setShown(needs.length);
        return;
      }
      let room = base - burgerGhost.getBoundingClientRect().width;
      let count = 0;
      // Keep #1, #2 … while the next one fits beside the burger.
      for (const need of needs) {
        if (need > room) break;
        room -= need;
        count += 1;
      }
      setShown(count);
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(bar);
    observer.observe(lead);
    observer.observe(burgerGhost);
    for (const child of Array.from(ghost.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [keys, hasMenu, equalWidth]);

  const inRow = items.slice(0, shown);
  // equalWidth: the measured width reaches the row's items through a variable (HeaderMenu.css).
  const itemsRowStyle =
    equalWidth && itemWidth !== undefined
      ? ({ ...ITEMS_ROW, '--header-item-width': `${itemWidth}px` } as CSSProperties)
      : ITEMS_ROW;
  const inBurger = items.slice(shown);
  const burgerShown = hasMenu || inBurger.length > 0;
  const burgerUnmeasured = !measured && !burgerShown;
  // A marked item in the burger: the burger shows the dot (absolute, no width: the measure copy
  // below carries it too, and its width stays the same). Before the browser has measured, any
  // marked item counts: the server HTML shows the burger on a phone (CSS hides it from laptop
  // width up), where a marked item has no room in the row, so the dot is there at first paint
  // instead of popping in after the measure (owner 2026-12-10: no blink).
  const burgerMarked = (measured ? inBurger : items).some((item) => item.mark);
  const burgerButton = (
    <Button
      variant={BUTTON_VARIANT.GHOST}
      icon={Menu}
      badge={burgerMarked ? true : undefined}
      aria-label={
        burgerMarked
          ? `${t('navigation.headerMenu')} (${t('navigation.new')})`
          : t('navigation.headerMenu')
      }
    />
  );
  const closeAfterAction = (event: MouseEvent<HTMLElement>) => {
    if (endsInteraction(event)) setOpen(false);
  };

  return (
    <Stack
      ref={barRef}
      direction="row"
      align="center"
      justify="end"
      gap="none"
      flex="1"
      className="dndev-header-priority"
      style={BAR}
    >
      <Stack
        ref={ghostRef}
        direction="row"
        gap="tight"
        width="fit"
        rigid
        nowrap
        aria-hidden
        inert
        style={GHOST}
      >
        {items.map((item) => (
          <Stack key={item.key} direction="row" width="fit">
            {item.node}
          </Stack>
        ))}
      </Stack>
      <Stack
        ref={burgerGhostRef}
        direction="row"
        width="fit"
        rigid
        aria-hidden
        inert
        style={GHOST}
      >
        {burgerButton}
      </Stack>

      <Stack
        ref={pinnedRef}
        direction="row"
        align="center"
        gap="tight"
        width="fit"
        rigid
        flex={FIXED}
      >
        {pinned}
      </Stack>

      <Stack
        direction="row"
        align="center"
        justify="end"
        gap="none"
        wrap="wrap"
        width="fit"
        data-header-items=""
        data-equal-width={equalWidth || undefined}
        style={itemsRowStyle}
      >
        <Stack aria-hidden style={SPACER}>
          {null}
        </Stack>
        {inRow.map((item) => (
          <Stack
            key={item.key}
            direction="row"
            align="center"
            width="fit"
            style={ITEM}
          >
            {item.node}
          </Stack>
        ))}
      </Stack>

      {(burgerShown || burgerUnmeasured) && (
        <Stack
          direction="row"
          align="center"
          gap="tight"
          width="fit"
          rigid
          flex={FIXED}
          data-header-burger=""
          data-unmeasured={burgerUnmeasured || undefined}
          style={BURGER}
        >
          <Popover
            open={open}
            onOpenChange={setOpen}
            align="end"
            className="dndev-menu-content dndev-header-menu-panel"
            trigger={burgerButton}
          >
            <Stack gap="none" onClick={closeAfterAction}>
              {inBurger.map((item) => (
                <Stack key={item.key} direction="row">
                  {item.node}
                </Stack>
              ))}
              {menu}
            </Stack>
          </Popover>
        </Stack>
      )}
    </Stack>
  );
}

export default HeaderPriorityMenu;
