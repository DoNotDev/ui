// packages/ui/src/components/layout/components/__tests__/HeaderPriorityMenu.dom.test.tsx

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { HeaderPriorityMenu } from '../header/HeaderPriorityMenu';

/**
 * The server cannot measure: its HTML must already paint the right row (no jump on hydration).
 * Every item is in a wrapping, clipped row (what has no room drops to a hidden second line), and
 * that row is as wide as its items and never grows, so `pinned` stays against them.
 */
describe('HeaderPriorityMenu server markup', () => {
  const host = document.createElement('div');
  host.innerHTML = renderToString(
    <HeaderPriorityMenu
      pinned={<span>cart</span>}
      items={[
        { key: 'a', node: <i>item-a</i> },
        { key: 'b', node: <i>item-b</i> },
      ]}
      menu={<span>language</span>}
    />
  );
  const row = host.querySelector<HTMLElement>('[data-wrap="wrap"]');

  it('keeps every item, in priority order, after a spacer, each as tall as the row', () => {
    expect(row).not.toBeNull();
    const children = Array.from(row!.children) as HTMLElement[];
    expect(children[0]!.getAttribute('aria-hidden')).toBe('true');
    expect(children.slice(1).map((c) => c.textContent)).toEqual(['item-a', 'item-b']);
    for (const child of children) expect(child.style.blockSize).toBe('100%');
  });

  it('clips the row and sizes it to its items: it never grows (pinned stays against the items)', () => {
    expect(row!.style.overflow).toBe('hidden');
    expect(row!.style.flex).toBe('0 1 auto');
    expect(row!.getAttribute('data-width')).toBe('fit');
  });

  it('puts pinned before the row and the burger after it', () => {
    const bar = row!.parentElement!;
    const order = Array.from(bar.children).map((c) => c.textContent);
    // Measuring copies (items, burger: hidden), pinned, items row, burger.
    expect(order[2]).toBe('cart');
    expect(bar.children[3]).toBe(row);
    expect(bar.children[4]!.querySelector('button[aria-label]')).not.toBeNull();
  });
});

// Owner 2026-12-01: no burger when everything fits. Without `menu`, the burger shows only when an
// item has no room. The server cannot measure: its HTML carries the burger, marked unmeasured,
// which CSS hides from laptop width up (HeaderMenu.css). A phone gets it from the first paint
// (it popped in after hydration, a layout shift), a desktop never sees it.
describe('HeaderPriorityMenu without menu', () => {
  it('server HTML: the burger is there, marked unmeasured, after the items row', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(
      <HeaderPriorityMenu pinned={<span>cart</span>} items={[{ key: 'a', node: <i>item-a</i> }]} />
    );
    const row = host.querySelector<HTMLElement>('[data-header-items]')!;
    const bar = row.parentElement!;
    expect(bar.classList.contains('dndev-header-priority')).toBe(true);
    const burger = bar.lastElementChild as HTMLElement;
    expect(burger.hasAttribute('data-header-burger')).toBe(true);
    expect(burger.hasAttribute('data-unmeasured')).toBe(true);
    expect(burger.querySelector('button[aria-label]')).not.toBeNull();
  });

  it('with menu, the burger is never marked unmeasured', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(
      <HeaderPriorityMenu items={[{ key: 'a', node: <i>item-a</i> }]} menu={<span>language</span>} />
    );
    expect(host.querySelector('[data-header-burger]')!.hasAttribute('data-unmeasured')).toBe(false);
  });
});
