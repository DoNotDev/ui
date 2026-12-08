// packages/ui/src/routing/__tests__/samePageScroll.test.ts

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@donotdev/core', () => ({
  stripTrailingSlash: (pathname: string) => pathname.replace(/\/+$/, '') || '/',
}));

import { pageUrlKey, scrollToTopIfCurrentUrl } from '../samePageScroll';

let scrollTo: ReturnType<typeof vi.fn>;
let reducedMotion = false;

beforeEach(() => {
  reducedMotion = false;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reducedMotion, media: query }));
  const main = document.createElement('main');
  main.setAttribute('role', 'main');
  scrollTo = vi.fn();
  main.scrollTo = scrollTo as unknown as typeof main.scrollTo;
  document.body.appendChild(main);
  window.history.replaceState(null, '', '/en/produits?page=2');
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('pageUrlKey', () => {
  it('ignores a trailing slash, keeps the query', () => {
    expect(pageUrlKey('/en/produits/', '?a=1')).toBe('/en/produits?a=1');
    expect(pageUrlKey('/', '')).toBe('/');
  });
});

describe('scrollToTopIfCurrentUrl', () => {
  it('same path and query: smooth scroll of <main> to the top', () => {
    scrollToTopIfCurrentUrl('/en/produits?page=2');
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('trailing slash difference is still the same page', () => {
    scrollToTopIfCurrentUrl('/en/produits/?page=2');
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('reduced motion: instant scroll', () => {
    reducedMotion = true;
    scrollToTopIfCurrentUrl('/en/produits?page=2');
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  it('another page, another query or a #hash target: no scroll (the router handles it)', () => {
    scrollToTopIfCurrentUrl('/en/contact');
    scrollToTopIfCurrentUrl('/en/produits?page=3');
    scrollToTopIfCurrentUrl('/en/produits?page=2#avis');
    scrollToTopIfCurrentUrl('https://example.com/en/produits?page=2');
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
