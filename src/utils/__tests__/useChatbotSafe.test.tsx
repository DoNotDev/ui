// @vitest-environment happy-dom
// packages/ui/src/utils/__tests__/useChatbotSafe.test.tsx

import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '@donotdev/core';

// The safe bot: the real hook or the degraded API, decided once at module load; the framework
// mount renders (and loads the bot chunk) only with `appConfig.ai.chatbot`.

/** The config context of the module instance the test imported (modules are reset per test). */
async function configWrapper() {
  const { AppConfigContext } = await import('@donotdev/core');
  return (config: AppConfig, children: ReactNode) => (
    <AppConfigContext.Provider value={config}>{children}</AppConfigContext.Provider>
  );
}

// Each test imports fresh module graphs (reset per test): slow under a full-suite load.
vi.setConfig({ testTimeout: 30_000 });

describe('useChatbotSafe / ChatBot mount', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock('@donotdev/ai');
    vi.doUnmock('@donotdev/ai/chatbot/react');
  });

  it('@donotdev/ai aliased empty: degraded API, not available, nothing mounted', async () => {
    vi.doMock('@donotdev/ai', () => ({ useChatbot: undefined }));
    const { ChatBot, isChatbotAvailable, useChatbotSafe } = await import('../useChatbotSafe');
    const withConfig = await configWrapper();
    expect(isChatbotAvailable).toBe(false);
    expect(useChatbotSafe('status')).toBe('degraded');
    expect(useChatbotSafe('isAvailable')).toBe(false);
    expect(useChatbotSafe('messages')).toEqual([]);
    expect(useChatbotSafe('open')()).toBeUndefined();
    const { container } = render(
      withConfig({ ai: { chatbot: { bot: 'shop' } } }, <ChatBot />)
    );
    expect(container.innerHTML).toBe('');
  });

  it('installed: delegates to the real hook', async () => {
    const real = vi.fn((key: string) => (key === 'isAvailable' ? true : null));
    vi.doMock('@donotdev/ai', () => ({ useChatbot: real }));
    const { isChatbotAvailable, useChatbotSafe } = await import('../useChatbotSafe');
    expect(isChatbotAvailable).toBe(true);
    expect(useChatbotSafe('isAvailable')).toBe(true);
    expect(real).toHaveBeenCalledWith('isAvailable');
  });

  it('config-gated mount: no ai.chatbot (or ui none) renders nothing and loads no chunk; with it the bot loads', async () => {
    const loaded = vi.fn();
    vi.doMock('@donotdev/ai', () => ({ useChatbot: () => null }));
    vi.doMock('@donotdev/ai/chatbot/react', () => {
      loaded();
      return { ChatBot: () => <span>bot</span> };
    });
    const { ChatBot } = await import('../useChatbotSafe');
    const withConfig = await configWrapper();

    const off = render(withConfig({}, <ChatBot />));
    const none = render(withConfig({ ai: { chatbot: { bot: 'shop', ui: 'none' } } }, <ChatBot />));
    await new Promise((r) => setTimeout(r, 20));
    expect(off.container.innerHTML).toBe('');
    expect(none.container.innerHTML).toBe('');
    expect(loaded).not.toHaveBeenCalled();

    render(withConfig({ ai: { chatbot: { bot: 'shop' } } }, <ChatBot />));
    expect(await screen.findByText('bot')).toBeTruthy();
    expect(loaded).toHaveBeenCalledTimes(1);
  });
});
