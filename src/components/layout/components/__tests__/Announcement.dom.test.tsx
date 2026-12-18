// packages/ui/src/components/layout/components/__tests__/Announcement.dom.test.tsx

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useThemeStore } from '@donotdev/core';

import Announcement from '../Announcement';
import type { AnnouncementItem } from '../Announcement';

vi.mock('@donotdev/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@donotdev/core')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const ITEMS: AnnouncementItem[] = [
  { id: 'pause', message: 'No shipping until 4 January', variant: 'accent', icon: <i>tree</i> },
  { id: 'sale', message: 'Sale on' },
];

beforeEach(() => {
  useThemeStore.setState({ dismissedAnnouncements: [] });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const messages = (container: HTMLElement) =>
  [...container.querySelectorAll('.dndev-announcement-message')].map((node) => node.textContent);
const dismissOf = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLButtonElement>(`.dndev-announcement-item[data-announcement="${id}"] button`)!;
const showOf = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLButtonElement>(`.dndev-announcement-show[data-announcement="${id}"] button`);

describe('Announcement', () => {
  it('renders nothing on the server (dismissals are only known in the browser)', () => {
    expect(renderToString(<Announcement items={ITEMS} />)).toBe('');
  });

  it('hydrates the empty server HTML, then shows the messages', () => {
    const host = document.createElement('div');
    document.body.append(host);
    host.innerHTML = renderToString(<Announcement items={ITEMS} />);
    const errors = vi.spyOn(console, 'error');
    let root: ReturnType<typeof hydrateRoot> | undefined;
    act(() => {
      root = hydrateRoot(host, <Announcement items={ITEMS} />);
    });
    expect(errors).not.toHaveBeenCalled();
    expect(messages(host)).toEqual(['No shipping until 4 January', 'Sale on']);
    expect(host.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe('announcement.label');
    act(() => root!.unmount());
    host.remove();
  });

  it('renders nothing without a message', () => {
    const { container } = render(<Announcement items={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('shrinks a dismissed message to its show-again button, which takes the focus', () => {
    const { container } = render(<Announcement items={ITEMS} />);
    expect(showOf(container, 'pause')).toBeNull();
    expect(dismissOf(container, 'pause').getAttribute('aria-label')).toBe('announcement.dismiss');

    fireEvent.click(dismissOf(container, 'pause'));

    expect(messages(container)).toEqual(['Sale on']);
    expect(useThemeStore.getState().dismissedAnnouncements).toEqual(['pause']);
    const show = showOf(container, 'pause')!;
    expect(show.getAttribute('aria-label')).toBe('announcement.show');
    expect(show.textContent).toBe('tree');
    expect(document.activeElement).toBe(show);
  });

  it('opens a dismissed message again, its dismiss button taking the focus', () => {
    useThemeStore.setState({ dismissedAnnouncements: ['pause', 'sale'] });
    const { container } = render(<Announcement items={ITEMS} />);
    expect(messages(container)).toEqual([]);

    fireEvent.click(showOf(container, 'sale')!);

    expect(messages(container)).toEqual(['Sale on']);
    expect(useThemeStore.getState().dismissedAnnouncements).toEqual(['pause']);
    expect(showOf(container, 'sale')).toBeNull();
    expect(document.activeElement).toBe(dismissOf(container, 'sale'));
  });

  it('colours the card and its show-again button by the variant, on the floating surface', () => {
    const { container } = render(<Announcement items={ITEMS} />);
    const cards = [...container.querySelectorAll('.dndev-announcement-item')];
    expect(cards.map((card) => card.classList.contains('dndev-floating'))).toEqual([true, true]);
    expect(cards.map((card) => card.getAttribute('data-variant'))).toEqual(['accent', null]);

    fireEvent.click(dismissOf(container, 'pause'));
    const show = container.querySelector('.dndev-announcement-show')!;
    expect(show.classList.contains('dndev-floating')).toBe(true);
    expect(show.getAttribute('data-variant')).toBe('accent');
  });

  it('shows a message open again under a new id', () => {
    useThemeStore.setState({ dismissedAnnouncements: ['pause'] });
    const { container } = render(
      <Announcement items={[{ id: 'pause-v2', message: 'No shipping until 5 January' }]} />
    );
    expect(messages(container)).toEqual(['No shipping until 5 January']);
  });
});
