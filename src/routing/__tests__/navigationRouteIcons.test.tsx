// packages/ui/src/routing/__tests__/navigationRouteIcons.test.tsx

import { Home } from 'lucide-react';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ value: null as unknown }));

vi.mock('@donotdev/ui/routing/hooks', () => ({ useRoutePath: () => '/' }));
vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  getDndevConfig: () => config.value,
  useTranslation: () => ({ t: (_k: string, d?: string) => d ?? _k }),
}));
vi.mock('../useNavigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../useNavigation')>()),
  useNavigationItems: () => [],
}));
vi.mock('../Link', () => ({
  Link: ({ children, path, ...rest }: { children?: ReactNode; path: string } & Record<string, unknown>) => (
    <a href={path} {...rest}>{children}</a>
  ),
}));

import { DnDevNavigationMenu } from '../DnDevNavigationMenu';

const routes = [{ label: 'Home', path: '/', icon: 'Home' }] as never;

afterEach(() => {
  config.value = null;
});

describe('navigation item with a route icon (server render)', () => {
  // REGRESSION: a route's PageMeta icon (`<Home />`, the name 'Home') took the lazy path:
  // an empty Suspense placeholder in the server HTML, the svg only after hydration
  it('contains the svg and no Suspense placeholder when the route module registers the icon', () => {
    config.value = { routes: { icons: { Home } } };
    const html = renderToString(<DnDevNavigationMenu routes={routes} />);
    expect(html).toContain('<svg');
    expect(html).toContain('lucide-house');
    expect(html).not.toContain('<!--$-->');
  });
});
