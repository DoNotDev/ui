// packages/ui/src/internal/layout/__tests__/useFixedFooterHeight.test.tsx

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFixedFooterHeight } from '../useFixedFooterHeight';

const published = () =>
  document.documentElement.style.getPropertyValue('--footer-row-height');

let observe: ResizeObserverCallback | undefined;

function Layout({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFixedFooterHeight(ref, active, null);
  return (
    <div ref={ref}>
      <main role="main" />
      <footer role="contentinfo" />
    </div>
  );
}

function stubObserver() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        observe = callback;
      }
      observe() {}
      disconnect() {}
    }
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty('--footer-row-height');
});

describe('useFixedFooterHeight', () => {
  it('publishes the footer row height on <html>, follows its resize, removes it on unmount', () => {
    stubObserver();
    const height = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(50);
    const view = render(<Layout active />);
    expect(published()).toBe('50px');

    height.mockReturnValue(72);
    act(() => observe!([], {} as ResizeObserver));
    expect(published()).toBe('72px');

    view.unmount();
    expect(published()).toBe('');
  });

  it('publishes nothing while the footer scrolls with the page (not a grid row)', () => {
    stubObserver();
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(50);
    render(<Layout active={false} />);
    expect(published()).toBe('');
  });

  it('publishes nothing for a hidden footer (height 0)', () => {
    stubObserver();
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0);
    render(<Layout active />);
    expect(published()).toBe('');
  });
});

describe('bottom Floating sits above the fixed footer row', () => {
  it('Floating.css offsets the bottom placements by --footer-row-height, with the ActionBar', () => {
    const css = readFileSync(
      resolve(
        __dirname,
        '../../../../../components/src/atomic/Floating/Floating.css'
      ),
      'utf8'
    );
    expect(css).toMatch(
      /var\(--action-bar-height, 0px\) \+ var\(--footer-row-height, 0px\)/
    );
  });
});
