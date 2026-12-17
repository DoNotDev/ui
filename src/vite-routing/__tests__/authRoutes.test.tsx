// packages/ui/src/vite-routing/__tests__/authRoutes.test.tsx

import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { PageAuth, PageMetaAuth } from '@donotdev/core';

vi.mock('@donotdev/components', () => ({ Spinner: () => null }));
vi.mock('@donotdev/core', async () => ({
  useLayout: () => () => undefined,
  isPublicPage: (await import('../../../../core/utils/src/common/pageAuth')).isPublicPage,
}));
vi.mock('../RootLayout', () => ({ RootLayout: () => null }));
vi.mock('../../routing/AuthGuard', () => ({ AuthGuard: () => null }));
vi.mock('../../routing/SignedInRedirect', () => ({ SignedInRedirect: () => null }));
vi.mock('../../routing/404', () => ({ default: () => null }));

import { AuthGuard } from '../../routing/AuthGuard';
import { createAppRouter } from '../AppRoutes';

/** `[label, auth, the auth AuthGuard receives (false: public, no AuthGuard)]` */
const SHAPES: Array<[string, PageMetaAuth | undefined, PageAuth | false]> = [
  ['true', true, { required: true }],
  ['false', false, false],
  ['undefined', undefined, false],
  ['{}', {}, false],
  ['{ required: false }', { required: false }, false],
  ['{ required: true }', { required: true }, { required: true }],
  ['{ required: false, role }', { required: false, role: 'admin' }, { required: false, role: 'admin' }],
  ['{ tier }', { tier: 'pro' }, { tier: 'pro' }],
];

const page = async () => ({ default: () => null });

/** The element the route `/compte` renders inside its LayoutRoute. */
function routeContent(auth: PageMetaAuth | undefined): ReactElement {
  const router = createAppRouter({
    routeGroups: [
      {
        label: 'pages',
        routes: [
          { path: '/', component: page },
          { path: '/compte', component: page, auth },
        ],
      },
    ],
  });
  const route = router.routes[0]!.children!.find((r) => r.path === 'compte')!;
  return (route.element as ReactElement<{ children: ReactElement }>).props.children;
}

// One rule for public or guarded (core pageAuth.ts): the Vite router passes a guarded
// page's auth to AuthGuard (then `can.navigate`), and renders a public page bare.
describe('Vite router: AuthGuard on guarded pages only', () => {
  it.each(SHAPES)('auth %s', (_, auth, guardAuth) => {
    const content = routeContent(auth) as ReactElement<{ auth?: PageAuth }>;
    if (guardAuth === false) {
      expect(content.type).not.toBe(AuthGuard);
    } else {
      expect(content.type).toBe(AuthGuard);
      expect(content.props.auth).toEqual(guardAuth);
    }
  });
});
