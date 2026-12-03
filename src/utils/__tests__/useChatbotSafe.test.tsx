// @vitest-environment happy-dom
// packages/ui/src/utils/__tests__/useChatbotSafe.test.tsx

import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '@donotdev/core';

// The safe bot: the real hook or the degraded API, decided once at module load; the framework
// mount is `@donotdev/ai`'s `ChatBotMount` (config-gated there: its own tests), absent when the
// package is aliased to an empty module.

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
  });

  it('@donotdev/ai aliased empty: degraded API, not available, nothing mounted', async () => {
    vi.doMock('@donotdev/ai', () => ({ useChatbot: undefined, ChatBotMount: undefined }));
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
    vi.doMock('@donotdev/ai', () => ({ useChatbot: real, ChatBotMount: undefined }));
    const { isChatbotAvailable, useChatbotSafe } = await import('../useChatbotSafe');
    expect(isChatbotAvailable).toBe(true);
    expect(useChatbotSafe('isAvailable')).toBe(true);
    expect(real).toHaveBeenCalledWith('isAvailable');
  });

  it('installed: the mount is the ai package\'s (launcher in the page, the bot loaded there on intent)', async () => {
    vi.doMock('@donotdev/ai', () => ({
      useChatbot: () => null,
      ChatBotMount: () => <span>mount</span>,
    }));
    const { ChatBot } = await import('../useChatbotSafe');
    const withConfig = await configWrapper();
    render(withConfig({ ai: { chatbot: { bot: 'shop' } } }, <ChatBot />));
    expect(screen.getByText('mount')).toBeTruthy();
  });

  it('the server render of the real mount holds the launcher', async () => {
    const { ChatBot } = await import('../useChatbotSafe');
    const withConfig = await configWrapper();
    const html = renderToString(withConfig({ ai: { chatbot: { bot: 'shop' } } }, <ChatBot />));
    expect(html).toContain('dndev-floating-control');
    expect(html).toContain('data-chatbot-launcher');
    expect(html).toMatch(/<button[^>]*aria-label="[^"]+"/);
    expect(renderToString(withConfig({}, <ChatBot />))).toBe('');
  });
});
