// packages/ui/src/components/layout/components/__tests__/HeaderNavigation.test.tsx

import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { NavigationItem } from '../../../../routing/useNavigation';
import HeaderNavigation from '../header/HeaderNavigation';

const nav = vi.hoisted(() => ({ isActive: false }));

vi.mock('../../../../routing/useNavigation', () => ({
  useNavigationItems: () => [],
  useNavigationRoute: (path: string): NavigationItem | undefined =>
    path === '/catalogue'
      ? {
          path,
          label: 'Catalogue',
          isActive: nav.isActive,
          hasChildren: false,
        }
      : undefined,
}));
vi.mock('../../../../routing/Link', () => ({
  Link: ({ path, children, ...props }: { path: string; children?: unknown }) => (
    <a href={path} {...props}>
      {children as never}
    </a>
  ),
}));
vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useBreakpoint: () => false,
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('HeaderNavigation single-item mode', () => {
  it('marks the current page with aria-current and data-active', () => {
    nav.isActive = true;
    const html = renderToString(<HeaderNavigation path="/catalogue" />);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-active="true"');
  });

  it('leaves other pages unmarked', () => {
    nav.isActive = false;
    const html = renderToString(<HeaderNavigation path="/catalogue" />);
    expect(html).toContain('Catalogue');
    expect(html).not.toContain('aria-current');
    expect(html).not.toContain('data-active');
  });

  // Owner 2026-12-01: a link to a page is a nav link, not a ghost Button
  it('renders the route as a nav link', () => {
    nav.isActive = false;
    const html = renderToString(<HeaderNavigation path="/catalogue" />);
    expect(html).toContain('data-role="nav-link"');
    expect(html).not.toContain('data-variant');
  });

  it('renders nothing for a route the user may not see', () => {
    expect(renderToString(<HeaderNavigation path="/pro" />)).toBe('');
  });

  it('badge: the count on the icon and in the accessible name; 0 shows none', () => {
    nav.isActive = false;
    const html = renderToString(<HeaderNavigation path="/catalogue" badge={3} />);
    expect(html).toContain('aria-label="Catalogue (3)"');
    expect(html).toMatch(/>3</);
    const none = renderToString(<HeaderNavigation path="/catalogue" badge={0} />);
    expect(none).toContain('aria-label="Catalogue"');
    expect(none).not.toMatch(/>0</);
  });

  it('badge true: the accent dot, and "new" in the accessible name', () => {
    nav.isActive = false;
    const html = renderToString(<HeaderNavigation path="/catalogue" badge />);
    expect(html).toContain('dndev-interactive-dot');
    expect(html).toContain('aria-label="Catalogue (navigation.new)"');
    expect(html).not.toContain('dndev-interactive-badge');
  });
});
