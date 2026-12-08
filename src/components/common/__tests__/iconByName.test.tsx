// packages/ui/src/components/common/__tests__/iconByName.test.tsx

import { Gem } from 'lucide-react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('@donotdev/core', () => ({ getDndevConfig: () => config.value }));

import { iconByName } from '../iconByName';

afterEach(() => {
  config.value = null;
});

describe('iconByName', () => {
  it('theme icon from the build-time registry: the imported component itself', () => {
    config.value = { themes: { icons: { Gem } } };
    expect(iconByName("'Gem'")).toBe(Gem);
  });

  it('registered theme icon server-renders its svg', () => {
    config.value = { themes: { icons: { Gem } } };
    const Icon = iconByName('Gem');
    expect(renderToString(<Icon className="x" />)).toContain('lucide-gem');
  });

  it('route icon from the build-time registry: the imported component itself', () => {
    config.value = { routes: { icons: { Gem } } };
    expect(iconByName('Gem')).toBe(Gem);
  });

  it('unregistered name throws, naming the icon and the fix', () => {
    config.value = { themes: { icons: { Gem } } };
    expect(() => iconByName('Rocket')).toThrow(
      /"Rocket" is not a registered icon name.*icon=\{Rocket\}.*import \{ Rocket \} from 'lucide-react'/
    );
  });

  it('throws without any registry', () => {
    expect(() => iconByName('Gem')).toThrow(/"Gem" is not a registered icon name/);
  });
});
