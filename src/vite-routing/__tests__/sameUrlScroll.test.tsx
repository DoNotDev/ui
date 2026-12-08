// packages/ui/src/vite-routing/__tests__/sameUrlScroll.test.tsx

import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const passThrough = ({ children }: { children?: ReactNode }) => <>{children}</>;

vi.mock('@donotdev/components', () => ({ Spinner: () => null }));
vi.mock('@donotdev/core', () => ({
  globalEmitter: { emit: () => undefined },
  isClient: () => true,
  QueryProviders: ({ children }: { children?: ReactNode }) => <>{children}</>,
  stripTrailingSlash: (pathname: string) => pathname.replace(/\/+$/, '') || '/',
}));
vi.mock('../../internal/layout/DnDevLayout', () => ({
  DnDevLayout: ({ children }: { children?: ReactNode }) => <main role="main">{children}</main>,
}));
vi.mock('../../internal/providers/UIProviders', () => ({
  UIProviders: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('../../routing/AuthReturnTo', () => ({ AuthReturnTo: () => null }));
vi.mock('../../utils/useAuthSafe', () => ({ PasswordResetCallback: () => null }));
vi.mock('../../utils/useChatbotSafe', () => ({ ChatBot: () => null }));
vi.mock('../../internal/layout/components/AutoMetaTags', () => ({ default: () => null }));
vi.mock('../../components/cookie-consent/ConsentBanner', () => ({ default: () => null }));
vi.mock('../../internal/layout/components/PWAUpdateNotification', () => ({
  default: () => null,
}));
vi.mock('../../components/common/RedirectOverlay', () => ({ RedirectOverlay: () => null }));

import { RootLayout } from '../RootLayout';

let scrollTo: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp() {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          { index: true, element: passThrough({ children: 'home' }) },
          { path: 'about', element: passThrough({ children: 'about' }) },
        ],
      },
    ],
    { initialEntries: ['/'] }
  );
  render(<RouterProvider router={router} />);
  const main = document.querySelector('main[role="main"]') as HTMLElement;
  scrollTo = vi.fn();
  main.scrollTo = scrollTo as unknown as typeof main.scrollTo;
  return { router, main };
}

// Regression: a link to the page already shown snapped back instantly on Vite and did
// nothing on Next; both now scroll back smoothly through the same helper.
describe('Vite scroll restoration: same-page navigation', () => {
  it('navigating to the current URL smooth-scrolls <main> to the top', async () => {
    const { router, main } = renderApp();
    main.scrollTop = 500;
    await act(() => router.navigate('/'));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('navigating to another page resets <main> at once, without the smooth scroll', async () => {
    const { router, main } = renderApp();
    main.scrollTop = 500;
    await act(() => router.navigate('/about'));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(main.scrollTop).toBe(0);
  });
});

// preserveScroll on Vite is React Router's preventScrollReset: the restoration keeps <main>
// where it is (it used to reset it on every navigation, ignoring the option).
describe('Vite scroll restoration: preventScrollReset', () => {
  it('another page with preventScrollReset keeps the scroll position', async () => {
    const { router, main } = renderApp();
    main.scrollTop = 500;
    await act(() => router.navigate('/about', { preventScrollReset: true }));
    expect(main.scrollTop).toBe(500);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('the page already shown with preventScrollReset does not scroll up', async () => {
    const { router, main } = renderApp();
    main.scrollTop = 500;
    await act(() => router.navigate('/', { preventScrollReset: true }));
    expect(main.scrollTop).toBe(500);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('the next navigation without it resets again', async () => {
    const { router, main } = renderApp();
    main.scrollTop = 500;
    await act(() => router.navigate('/about', { preventScrollReset: true }));
    await act(() => router.navigate('/'));
    expect(main.scrollTop).toBe(0);
  });
});
