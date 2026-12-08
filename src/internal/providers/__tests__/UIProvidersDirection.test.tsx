// packages/ui/src/internal/providers/__tests__/UIProvidersDirection.test.tsx

/**
 * @fileoverview UIProviders gives Radix components the page direction
 * @description Every Radix root writes its own `dir` (its prop, else a `DirectionProvider`,
 * else `ltr`). UIProviders wraps the app in `DirectionProvider` with the direction of the
 * i18n language (`isRTLLanguage`, the rule `<html dir>` uses): the server render, which
 * hydration must match, carries it.
 */

import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { Tabs, Toolbar, ToolbarButton } from '@donotdev/components';

const current = vi.hoisted(() => ({ language: 'en' }));

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useTranslation: () => ({
    t: (key: string) => key,
    language: current.language,
    i18n: null,
  }),
}));
vi.mock('@donotdev/ui/routing/hooks', () => ({
  useNavigate: () => () => {},
  useRoutePath: () => '/',
}));
vi.mock('../../../crud/crudImports', () => ({
  FormNavigationProvider: ({ children }: { children: unknown }) => children,
  isCrudModuleAvailable: false,
}));

import { UIProviders } from '../UIProviders';

const previousConfig = globalThis._DNDEV_CONFIG_;
beforeAll(() => {
  // why: only the i18n key getAppTimeZone reads
  globalThis._DNDEV_CONFIG_ = { i18n: { timeZone: 'Europe/Paris' } } as unknown as typeof globalThis._DNDEV_CONFIG_;
});
afterAll(() => {
  globalThis._DNDEV_CONFIG_ = previousConfig;
});

function renderApp(language: string): string {
  current.language = language;
  return renderToString(
    <UIProviders>
      <Tabs defaultValue="a" items={[{ value: 'a', label: 'A', content: 'content' }]} />
      <Toolbar aria-label="Actions">
        <ToolbarButton>one</ToolbarButton>
      </Toolbar>
    </UIProviders>
  );
}

/** The `dir` Radix wrote on the root element that precedes this marker (Tabs) or carries it (Toolbar). */
function dirOf(html: string, marker: string): string | undefined {
  const tag = new RegExp(`<div[^>]*>(?=<[^>]*${marker})|<[^>]*${marker}[^>]*>`).exec(html)?.[0];
  return tag && /\sdir="(ltr|rtl)"/.exec(tag)?.[1];
}

describe('UIProviders direction for Radix components', () => {
  it.each(['ar', 'he'])('Tabs and Toolbar are rtl in %s', (language) => {
    const html = renderApp(language);
    expect(dirOf(html, 'role="tablist"')).toBe('rtl');
    expect(dirOf(html, 'role="toolbar"')).toBe('rtl');
  });

  it.each(['en', 'fr'])('Tabs and Toolbar are ltr in %s', (language) => {
    const html = renderApp(language);
    expect(dirOf(html, 'role="tablist"')).toBe('ltr');
    expect(dirOf(html, 'role="toolbar"')).toBe('ltr');
  });
});
