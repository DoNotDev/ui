// @vitest-environment happy-dom
// packages/ui/src/internal/layout/__tests__/DnDevLayoutDensity.test.tsx

/**
 * App density (owner 2026-12-12, docs/decisions/2026-12-12-fluid-type-space/): `density` in the
 * app config replaces the layout preset's default density, in the server HTML, so a shop keeps
 * the landing header and footer with standard text sizes and spacing.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// vi.hoisted: vi.mock factories and imports run before module-level constants.
const appConfig = vi.hoisted(
  (): { app: { name: string }; preset: string; density?: string } => ({
    app: { name: 'Shop' },
    preset: 'landing',
  })
);

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useLayout: (key: string) => (key === 'layoutPreset' ? 'landing' : null),
  useBreakpoint: () => false,
  useAppConfig: () => appConfig,
  useTranslation: () => ({ t: (key: string) => key, language: 'fr' }),
  useNavigationStore: (select: (state: object) => unknown) =>
    select({ navigating: false, endNavigation: () => {}, recordRoute: () => {} }),
  isDev: () => false,
}));
vi.mock('@donotdev/ui/routing/hooks', () => ({ useRoutePath: () => '/' }));
vi.mock('../../../components/cookie-consent/useCookieNoticeRequired', () => ({
  useCookieNoticeRequired: () => false,
}));
vi.mock('../../../components/layout/components/Breadcrumbs', () => ({
  default: () => null,
}));
vi.mock('../../../routing', () => ({ GoToWrapper: () => null }));
vi.mock('../config/presets', () => ({
  presetRegistry: {
    landing: { name: 'landing', header: {}, footer: {}, sidebar: {} },
  },
}));
vi.mock('../config/defaults', () => {
  const none = () => null;
  return {
    DEFAULT_SLOTS: {
      header: { start: none, center: none, end: none },
      sidebar: { top: none, content: none, bottom: none, defaultWidth: 240, minWidth: 48, maxWidth: 400 },
      mobile: { mergedBar: { trigger: none, top: none, content: none, bottom: none } },
    },
  };
});
vi.mock('../zones', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../zones')>()),
  DnDevSidebar: () => null,
  DnDevMergedBar: () => null,
}));

import { DnDevLayout } from '../DnDevLayout';

/** data-density of the layout wrapper in the server HTML. */
function serverDensity(): string | undefined {
  const html = renderToStaticMarkup(
    <DnDevLayout layout={{ breadcrumbs: 'never', header: () => null, footer: () => null }}>
      <p>Page</p>
    </DnDevLayout>
  );
  return html.match(/class="dndev-layout[^"]*"[^>]*data-density="([a-z]+)"/)?.[1];
}

describe('DnDevLayout density', () => {
  beforeEach(() => {
    delete appConfig.density;
  });

  it("takes the preset's default density when the app sets none (landing → expressive)", () => {
    expect(serverDensity()).toBe('expressive');
  });

  it("renders the app's density instead of the preset's default", () => {
    appConfig.density = 'standard';
    expect(serverDensity()).toBe('standard');
  });
});
