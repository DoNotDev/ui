// @vitest-environment happy-dom
// packages/ui/src/internal/layout/__tests__/DnDevLayoutFrame.test.tsx

/**
 * DnDevLayout `frame` (P3 layout split, D8): the app's server-rendered header and footer
 * take their zones in custom mode, with the same HTML as a `layout.header` /
 * `layout.footer` function, and the server HTML hydrates without a mismatch, keeping the
 * frame's DOM nodes while its islands become interactive.
 */

import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useLayout: (key: string) => (key === 'layoutPreset' ? 'landing' : null),
  useBreakpoint: () => false,
  useAppConfig: () => ({ app: { name: 'Shop' }, preset: 'landing' }),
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

/** An island inside the frame: state that only works once hydrated. */
function CartIsland() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" data-island onClick={() => setCount((n) => n + 1)}>
      {count}
    </button>
  );
}

/** What the server frame decodes to: host elements (server output) around an island. */
const HEADER = (
  <div className="shop-header">
    <a href="/">Wordmark</a>
    <CartIsland />
  </div>
);
const FOOTER = <p className="shop-footer">© 2026 Shop</p>;

const page = <p>Page</p>;

describe('DnDevLayout frame (server header / footer)', () => {
  it('places the frame in the zones in custom mode, same HTML as layout function slots', () => {
    const withFrame = renderToStaticMarkup(
      <DnDevLayout layout={{ breadcrumbs: 'never' }} frame={{ header: HEADER, footer: FOOTER }}>
        {page}
      </DnDevLayout>
    );
    const withFunctions = renderToStaticMarkup(
      <DnDevLayout
        layout={{ breadcrumbs: 'never', header: () => HEADER, footer: () => FOOTER }}
      >
        {page}
      </DnDevLayout>
    );
    expect(withFrame).toBe(withFunctions);
    expect(withFrame).toContain(
      '<header role="banner" class="header" data-custom="true"><div class="shop-header">'
    );
    expect(withFrame).toContain(
      '<footer role="contentinfo" class="footer" data-custom="true"><p class="shop-footer">'
    );
  });

  it('renders the announcement slot first in main, and nothing when it is unset', () => {
    const frame = { header: HEADER, footer: FOOTER };
    const withSlot = renderToStaticMarkup(
      <DnDevLayout
        layout={{ breadcrumbs: 'never', announcement: () => <p className="shop-notice">Closed</p> }}
        frame={frame}
      >
        {page}
      </DnDevLayout>
    );
    const without = renderToStaticMarkup(
      <DnDevLayout layout={{ breadcrumbs: 'never' }} frame={frame}>
        {page}
      </DnDevLayout>
    );
    const slot = '<p class="shop-notice">Closed</p>';
    expect(withSlot).toContain(`<main role="main" class="main" tabindex="-1">${slot}`);
    expect(withSlot.replace(slot, '')).toBe(without);
  });

  it('takes one zone from the frame and the other from the preset', () => {
    const html = renderToStaticMarkup(
      <DnDevLayout layout={{ breadcrumbs: 'never' }} frame={{ footer: FOOTER }}>
        {page}
      </DnDevLayout>
    );
    // Preset header (slotted mode), frame footer (custom mode)
    expect(html).toContain('<header role="banner" class="header"><div class="header-start">');
    expect(html).toContain('<footer role="contentinfo" class="footer" data-custom="true">');
  });

  it('hydrates the server HTML without a mismatch: same frame nodes, live islands', async () => {
    const tree: ReactNode = (
      <DnDevLayout layout={{ breadcrumbs: 'never' }} frame={{ header: HEADER, footer: FOOTER }}>
        {page}
      </DnDevLayout>
    );
    const host = document.createElement('div');
    document.body.append(host);
    host.innerHTML = renderToString(tree);
    const header = host.querySelector('.shop-header');
    const footer = host.querySelector('.shop-footer');
    const island = host.querySelector('[data-island]') as HTMLButtonElement;
    expect(header).not.toBeNull();
    expect(island.textContent).toBe('0');

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recoverable = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(host, tree, { onRecoverableError: recoverable });
    });
    expect(error).not.toHaveBeenCalled();
    expect(recoverable).not.toHaveBeenCalled();
    expect(host.querySelector('.shop-header')).toBe(header);
    expect(host.querySelector('.shop-footer')).toBe(footer);
    expect(host.querySelector('[data-island]')).toBe(island);

    await act(async () => {
      island.click();
    });
    expect(island.textContent).toBe('1');

    act(() => root?.unmount());
    host.remove();
    error.mockRestore();
  });

  it('throws when a zone is set as frame and as layout slot', () => {
    expect(() =>
      renderToStaticMarkup(
        <DnDevLayout layout={{ header: () => HEADER }} frame={{ header: HEADER }}>
          {page}
        </DnDevLayout>
      )
    ).toThrow(/header is set twice: as server frame \(src\/app\/AppFrame\.tsx, frame\.header\) and as layout\.header/);
    expect(() =>
      renderToStaticMarkup(
        <DnDevLayout layout={{ footer: () => FOOTER }} frame={{ footer: FOOTER }}>
          {page}
        </DnDevLayout>
      )
    ).toThrow(/footer is set twice/);
  });
});
