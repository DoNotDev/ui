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

  // Owner 2026-12-02: the last control hangs past the menu box (HeaderMenu.css) and was cut off
  // when a row Stack around the menu hid its overflow.
  it('never clips its own box: only the items row clips', () => {
    const bar = host.querySelector<HTMLElement>('.dndev-header-priority');
    expect(bar).not.toBeNull();
    expect(bar!.style.overflow).toBe('visible');
  });

  // Owner 2026-12-03: on a phone the server row has no room for the items; a shrinking burger
  // box squeezed its button past the screen edge until the browser measured.
  it('never shrinks pinned or the burger: only the items row gives way', () => {
    const bar = row!.parentElement!;
    expect((bar.children[2] as HTMLElement).style.flex).toBe('0 0 auto');
    expect((bar.children[4] as HTMLElement).style.flex).toBe('0 0 auto');
  });

  // Owner 2026-12-12: on a phone no item fits; a flex gap around the empty row left two gaps
  // between the cart and the burger. Each control brings its own leading gap, an empty row none.
  it('spaces each control by its own leading gap, never by a container gap', () => {
    const bar = row!.parentElement!;
    const children = Array.from(row!.children) as HTMLElement[];
    expect(bar.getAttribute('data-gap')).toBe('none');
    expect(row!.getAttribute('data-gap')).toBe('none');
    expect(children[0]!.style.marginInlineStart).toBe('');
    expect(children[0]!.style.marginInlineEnd).toBe('');
    for (const item of children.slice(1)) expect(item.style.marginInlineStart).toBe('var(--gap-sm)');
    expect((bar.children[4] as HTMLElement).style.marginInlineStart).toBe('var(--gap-sm)');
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

// Owner 2026-12-06: the row's items all as wide as the widest. The server cannot measure: the row
// is marked, and the width variable only comes with the browser's measure.
describe('HeaderPriorityMenu equalWidth', () => {
  const markup = (equalWidth?: boolean) => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(
      <HeaderPriorityMenu
        equalWidth={equalWidth}
        items={[
          { key: 'a', node: <i>item-a</i> },
          { key: 'b', node: <i>longer-item-b</i> },
        ]}
      />
    );
    return host.querySelector<HTMLElement>('[data-header-items]')!;
  };

  it('server HTML: marks the row, no width until the browser has measured', () => {
    const row = markup(true);
    expect(row.getAttribute('data-equal-width')).toBe('true');
    expect(row.style.getPropertyValue('--header-item-width')).toBe('');
  });

  it('is off by default', () => {
    expect(markup().hasAttribute('data-equal-width')).toBe(false);
  });
});
