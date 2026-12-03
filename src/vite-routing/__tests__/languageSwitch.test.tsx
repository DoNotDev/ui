// packages/ui/src/vite-routing/__tests__/languageSwitch.test.tsx

import { fireEvent, render } from '@testing-library/react';
import { Suspense, useSyncExternalStore } from 'react';
import { Outlet, RouterProvider, useParams } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

// A Vite app with two languages, configured before the framework modules load (the
// virtual modules set it in an app): the real platform detection reads it.
vi.hoisted(() => {
  // why: test fixture of the framework config the Vite virtual modules write at load
  (globalThis as unknown as { _DNDEV_CONFIG_: unknown })._DNDEV_CONFIG_ = {
    platform: 'vite',
    i18n: { languages: ['en', 'fr'], fallback: 'en', eager: [], mapping: {} },
  };
});

/** The language store: `setLanguage` changes the language in place, subscribers re-render. */
const store = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let state = {
    isReady: true,
    currentLanguage: 'en',
    availableLanguages: [] as never[],
    isLoading: false,
    setLanguage: async (lng: string) => {
      state = { ...state, currentLanguage: lng };
      listeners.forEach((listener) => listener());
    },
  };
  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});

vi.mock('@donotdev/stores', () => {
  type State = ReturnType<typeof store.get>;
  const useLanguageStore = <T,>(select: (s: State) => T): T =>
    useSyncExternalStore(store.subscribe, () => select(store.get()));
  useLanguageStore.getState = store.get;
  return { useLanguageStore };
});
vi.mock('@donotdev/components', () => ({
  Spinner: () => null,
  isRTLLanguage: () => false,
}));
vi.mock('@donotdev/core', () => ({ useLayout: () => () => undefined }));
vi.mock('../../../../core/i18n/src/hooks/useTranslation', () => ({
  useTranslation: () => ({ i18n: { language: 'en' }, ready: true }),
}));
vi.mock('../../../../core/i18n/src/instance.vite', () => ({
  getI18nInstance: vi.fn(),
}));
vi.mock('../RootLayout', () => ({
  RootLayout: () => (
    <Suspense fallback={null}>
      <Outlet />
    </Suspense>
  ),
}));
vi.mock('../../routing/AuthGuard', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../routing/SignedInRedirect', () => ({ SignedInRedirect: () => null }));

import { useLanguageSelector } from '../../../../core/i18n/src/utils/languageSelector';
import { createAppRouter } from '../AppRoutes';

/** A record page in the app's language, with the framework language switch. */
function WorkshopPage() {
  const { id } = useParams();
  const { currentLanguage, changeLanguage } = useLanguageSelector();
  return (
    <main>
      <h1>{currentLanguage === 'fr' ? `Atelier du client ${id}` : `Client ${id} workshop`}</h1>
      <button type="button" onClick={() => void changeLanguage('fr')}>
        Français
      </button>
    </main>
  );
}

// REGRESSION: switching language in a multilingual Vite app gave a blank page (the
// router was rebuilt under a /fr basename, RouterProvider kept the old router's state).
describe('Vite language switch', () => {
  it('keeps the same URL and router, and renders the page in the new language', async () => {
    window.history.replaceState(null, '', '/clients/42/atelier?tab=notes');
    const router = createAppRouter({
      routeGroups: [
        {
          label: 'pages',
          routes: [
            { path: '/', component: async () => ({ default: () => null }) },
            {
              path: '/clients/:id/atelier',
              component: async () => ({ default: WorkshopPage }),
            },
          ],
        },
      ],
    });
    const { findByRole, getByRole } = render(<RouterProvider router={router} />);
    expect((await findByRole('heading')).textContent).toBe('Client 42 workshop');

    fireEvent.click(getByRole('button', { name: 'Français' }));

    expect((await findByRole('heading', { name: 'Atelier du client 42' })).textContent).toBe(
      'Atelier du client 42'
    );
    expect(`${window.location.pathname}${window.location.search}`).toBe(
      '/clients/42/atelier?tab=notes'
    );
    expect(router.state.location.pathname).toBe('/clients/42/atelier');
    expect(router.basename).toBe('/');
    router.dispose();
  });
});
