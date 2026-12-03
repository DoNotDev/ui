// packages/ui/src/internal/layout/components/__tests__/FooterServer.test.tsx

/**
 * Server footer pieces (`footer/*.rsc.tsx`, `@donotdev/ui/rsc`) render the same HTML as
 * the client ones for the same app and translations: an app moving its footer to the
 * server frame (P3 layout split, D8) keeps the same markup. The server versions read
 * the app from props (no context) and translate with `@donotdev/core/rsc`.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AppMetadata } from '@donotdev/core';

const state = vi.hoisted(() => ({
  app: {} as AppMetadata | undefined,
  notice: true,
  appUrl: undefined as string | undefined,
}));

/** Same translation for both: the key, marked, so a missing `t` call shows. */
const t = (key: string) => `T(${key})`;

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useTranslation: () => ({ t }),
  useAppConfig: (key?: string) => (key === 'app' ? state.app : { app: state.app }),
  getPlatformEnvVar: () => state.appUrl,
}));
vi.mock('@donotdev/core/rsc', () => ({ useTranslation: () => ({ t }) }));
vi.mock('../../../../components/cookie-consent/useCookieNoticeRequired', () => ({
  useCookieNoticeRequired: () => state.notice,
}));
vi.mock('../../../../routing/Link', () => ({
  Link: ({ path, children, ...props }: { path: string; children: unknown }) => (
    <a href={path} {...(props as object)}>
      {children as never}
    </a>
  ),
}));

import { FooterBranding as ClientBranding } from '../footer/FooterBranding';
import { FooterBranding as ServerBranding } from '../footer/FooterBranding.rsc';
import { FooterCopyright as ClientCopyright } from '../footer/FooterCopyright';
import { FooterCopyright as ServerCopyright } from '../footer/FooterCopyright.rsc';
import { FooterLegalLinks as ClientLinks } from '../footer/FooterLegalLinks';
import { FooterLegalLinks as ServerLinks } from '../footer/FooterLegalLinks.rsc';

const SHOP: AppMetadata = {
  name: 'Boutique',
  footer: {
    legalLinks: [
      { path: '/legal/cgv', label: 'shop:footer.cgv' },
      { path: '/legal/privacy', label: 'footer.legal.privacyPolicy' },
      { path: '#cookie-settings', label: 'footer.legal.cookieSettings' },
    ],
  },
};

const html = renderToStaticMarkup;

afterEach(() => {
  state.notice = true;
  state.appUrl = undefined;
  vi.unstubAllEnvs();
});

describe('server footer pieces render the client HTML', () => {
  it.each([
    ['custom links', SHOP],
    ['framework default links', { name: 'App' }],
    ['links hidden (legalLinks: null)', { name: 'App', footer: { legalLinks: null } }],
    ['no footer (footer: null)', { name: 'App', footer: null }],
    ['no app config (appConfig.app unset)', undefined],
    [
      'only the cookie-settings link',
      { name: 'App', footer: { legalLinks: [{ path: '#cookie-settings', label: 'footer.legal.cookieSettings' }] } },
    ],
  ] as Array<[string, AppMetadata | undefined]>)('FooterLegalLinks: %s, with and without a cookie notice', (_, app) => {
    state.app = app;
    for (const notice of [true, false]) {
      state.notice = notice;
      for (const props of [{}, { direction: 'row', wrap: 'wrap', align: 'center' } as const]) {
        expect(html(<ServerLinks app={app} {...props} />)).toBe(html(<ClientLinks {...props} />));
      }
    }
  });

  it('FooterLegalLinks: the cookie-settings link shows only with a cookie notice', () => {
    state.app = SHOP;
    expect(html(<ServerLinks app={SHOP} />)).toContain('href="#cookie-settings"');
    state.notice = false;
    expect(html(<ServerLinks app={SHOP} />)).not.toContain('href="#cookie-settings"');
    expect(html(<ServerLinks app={SHOP} />)).toContain('T(shop:footer.cgv)');
  });

  it('FooterCopyright: same notice, app name override, footer: null renders nothing', () => {
    for (const app of [SHOP, { name: 'App', footer: null }, {}, undefined] as Array<AppMetadata | undefined>) {
      state.app = app;
      expect(html(<ServerCopyright app={app} year={2026} />)).toBe(
        html(<ClientCopyright year={2026} />)
      );
      expect(html(<ServerCopyright app={app} appName="Other" year={2026} className="x" />)).toBe(
        html(<ClientCopyright appName="Other" year={2026} className="x" />)
      );
    }
    expect(html(<ServerCopyright app={SHOP} year={2026} />)).toContain(
      '© 2026 Boutique. T(footer.legal.allRightsReserved)'
    );
  });

  it('FooterBranding: same link for a consumer app and for donotdev.com', () => {
    expect(html(<ServerBranding />)).toBe(html(<ClientBranding />));
    expect(html(<ServerBranding />)).toContain('href="https://donotdev.com"');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://donotdev.com');
    state.appUrl = 'https://donotdev.com';
    expect(html(<ServerBranding className="b" />)).toBe(html(<ClientBranding className="b" />));
    expect(html(<ServerBranding />)).toContain('AMBROISE-PARK');
  });
});
