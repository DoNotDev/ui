// packages/ui/src/components/layout/components/__tests__/HeaderPriorityMenuMark.dom.test.tsx

import { cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HeaderPriorityMenu } from '../header/HeaderPriorityMenu';

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

/**
 * jsdom has no layout: fake the widths the fit reads. The bar is 150px wide, every item 100px,
 * the burger 40px: the row keeps item #1 (150 - 40 = 110 >= 100) and item #2 goes into the burger.
 */
const realRect = Element.prototype.getBoundingClientRect;
const widthOf = (el: Element): number => {
  if (el.classList.contains('dndev-header-priority')) return 150;
  const parent = el.parentElement;
  if (parent?.hasAttribute('inert')) return el.tagName === 'BUTTON' ? 0 : 100;
  if (el.hasAttribute('inert') && parent?.classList.contains('dndev-header-priority')) {
    return el.children.length === 1 && el.firstElementChild?.tagName === 'BUTTON' ? 40 : 0;
  }
  return 0;
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const width = widthOf(this);
    return { ...realRect.call(this), width, right: width } as DOMRect;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Element.prototype.getBoundingClientRect = realRect;
});

const burgerOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-header-burger] button')!;
const dotOf = (el: HTMLElement) => el.querySelector('.dndev-interactive-dot');

describe('HeaderPriorityMenu item mark', () => {
  const items = (marked: 'a' | 'b' | undefined) => [
    { key: 'a', mark: marked === 'a', node: <i>item-a</i> },
    { key: 'b', mark: marked === 'b', node: <i>item-b</i> },
  ];

  it('shows the dot on the burger, and says so in its name, when a marked item is in it', () => {
    const { container } = render(<HeaderPriorityMenu items={items('b')} />);
    const burger = burgerOf(container);
    expect(dotOf(burger)).not.toBeNull();
    expect(burger.getAttribute('aria-label')).toBe('navigation.headerMenu (navigation.new)');
  });

  it('shows no dot when the marked item is still in the row', () => {
    const { container } = render(<HeaderPriorityMenu items={items('a')} />);
    const burger = burgerOf(container);
    expect(dotOf(burger)).toBeNull();
    expect(burger.getAttribute('aria-label')).toBe('navigation.headerMenu');
  });

  it('shows no dot when no item is marked', () => {
    const { container } = render(<HeaderPriorityMenu items={items(undefined)} />);
    expect(dotOf(burgerOf(container))).toBeNull();
  });

  it('server HTML (before the measure): a marked item puts the dot on the burger at first paint', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(<HeaderPriorityMenu items={items('b')} />);
    const burger = host.querySelector<HTMLElement>('[data-header-burger]')!;
    expect(burger.hasAttribute('data-unmeasured')).toBe(true);
    expect(dotOf(burger)).not.toBeNull();
  });

  it('server HTML: no marked item, no burger dot', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(<HeaderPriorityMenu items={items(undefined)} />);
    expect(dotOf(host.querySelector<HTMLElement>('[data-header-burger]')!)).toBeNull();
  });
});
