// packages/ui/src/routing/link/__tests__/InternalLink.next.test.tsx

import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const closeAll = vi.hoisted(() => vi.fn());
const startNavigation = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ isAuthenticated: false }));
const nextLinkProps = vi.hoisted(() => ({ last: {} as Record<string, unknown> }));
const scrollToTopIfCurrentUrl = vi.hoisted(() => vi.fn());

// next/link stub: records the props Link hands to it, renders its anchor
vi.mock('next/link', () => ({
  default: ({
    href,
    prefetch: _prefetch,
    replace: _replace,
    scroll: _scroll,
    onNavigate: _onNavigate,
    children,
    ...rest
  }: Record<string, unknown> & { href: string; children?: ReactNode }) => {
    nextLinkProps.last = {
      href,
      prefetch: _prefetch,
      replace: _replace,
      scroll: _scroll,
      onNavigate: _onNavigate,
      ...rest,
    };
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  },
}));
vi.mock('@donotdev/ui/routing/hooks', () => ({
  useLocalizedPath: () => (path: string) => `/en${path}`,
  useRoutePath: () => '/current',
}));
vi.mock('../../samePageScroll', () => ({ scrollToTopIfCurrentUrl }));
vi.mock('../../../utils/useAuthSafe', () => ({
  useAuthSafe: (key: 'isAuthenticated') => auth[key],
}));
vi.mock('@donotdev/core', () => ({
  useOverlayStore: (select: (s: { closeAll: () => void }) => unknown) =>
    select({ closeAll }),
  useNavigationStore: (
    select: (s: { startNavigation: (to?: string, from?: string) => void }) => unknown
  ) => select({ startNavigation }),
}));

import { InternalLink } from '../InternalLink.next';

beforeEach(() => {
  closeAll.mockReset();
  startNavigation.mockReset();
  scrollToTopIfCurrentUrl.mockReset();
  auth.isAuthenticated = false;
  nextLinkProps.last = {};
});

describe('InternalLink (Next.js, next/link)', () => {
  it('renders next/link with the localized absolute href (real <a href>)', () => {
    render(<InternalLink path="produits">Produits</InternalLink>);
    expect(nextLinkProps.last.href).toBe('/en/produits');
    expect(screen.getByRole('link', { name: 'Produits' }).getAttribute('href')).toBe(
      '/en/produits'
    );
  });

  it('keeps the localized href when a loosely typed caller also passes a raw href', () => {
    // NavigationMenu hands `href={path}` to its LinkComponent next to `path`
    const loose = { path: '/about', href: '/about' } as unknown as { path: string };
    render(<InternalLink {...loose}>About</InternalLink>);
    expect(screen.getByRole('link', { name: 'About' }).getAttribute('href')).toBe('/en/about');
  });

  it('prefetch default true → next/link default (null); false → disabled', () => {
    render(<InternalLink path="/a">A</InternalLink>);
    expect(nextLinkProps.last.prefetch).toBeNull();
    render(
      <InternalLink path="/b" prefetch={false}>
        B
      </InternalLink>
    );
    expect(nextLinkProps.last.prefetch).toBe(false);
  });

  it('signed in: prefetch true → full route (session tree is dynamic); false still disables', () => {
    auth.isAuthenticated = true;
    render(<InternalLink path="/a">A</InternalLink>);
    expect(nextLinkProps.last.prefetch).toBe(true);
    render(
      <InternalLink path="/b" prefetch={false}>
        B
      </InternalLink>
    );
    expect(nextLinkProps.last.prefetch).toBe(false);
  });

  it('same anchor HTML signed in and out (prefetch never reaches the markup)', () => {
    const { container: guest } = render(<InternalLink path="/a">A</InternalLink>);
    auth.isAuthenticated = true;
    const { container: signedIn } = render(<InternalLink path="/a">A</InternalLink>);
    expect(signedIn.innerHTML).toBe(guest.innerHTML);
  });

  it('passes replace, onClick and anchor attributes; starts the navigation and closes overlays', () => {
    const onClick = vi.fn();
    render(
      <InternalLink path="/a" replace onClick={onClick} className="nav" aria-label="Accueil">
        A
      </InternalLink>
    );
    expect(nextLinkProps.last.replace).toBe(true);
    expect(nextLinkProps.last.onClick).toBe(onClick);
    expect(nextLinkProps.last.className).toBe('nav');
    expect(nextLinkProps.last['aria-label']).toBe('Accueil');
    (nextLinkProps.last.onNavigate as () => void)();
    // Navigation store: target app path and the rendered route (the store skips same-route)
    expect(startNavigation).toHaveBeenCalledWith('/a', '/current');
    expect(closeAll).toHaveBeenCalledTimes(1);
  });

  // Regression: on Next, a click on the logo while on the home page did nothing (the App
  // Router renders nothing new for the current URL, so it never scrolls).
  it('on navigate, hands the localized href to the same-page scroll', () => {
    render(<InternalLink path="/">Home</InternalLink>);
    expect(scrollToTopIfCurrentUrl).not.toHaveBeenCalled();
    (nextLinkProps.last.onNavigate as () => void)();
    expect(scrollToTopIfCurrentUrl).toHaveBeenCalledWith('/en/');
  });

  it('scroll to the top by default; preserveScroll → next/link scroll={false}, no same-page scroll', () => {
    render(<InternalLink path="/a">A</InternalLink>);
    expect(nextLinkProps.last.scroll).toBe(true);
    render(
      <InternalLink path="/?page=2" preserveScroll>
        Page 2
      </InternalLink>
    );
    expect(nextLinkProps.last.scroll).toBe(false);
    (nextLinkProps.last.onNavigate as () => void)();
    expect(scrollToTopIfCurrentUrl).not.toHaveBeenCalled();
  });
});
