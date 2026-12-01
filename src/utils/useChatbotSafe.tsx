'use client';
// packages/ui/src/utils/useChatbotSafe.tsx

/**
 * @fileoverview Safe useChatbot wrapper and the config-gated bot mount
 * @description The decision-tree bot when `@donotdev/ai` is installed, degraded when it is not:
 * `useChatbotSafe(key)` (the bot's API or `DEGRADED_CHATBOT_API`), `isChatbotAvailable` (the
 * package is installed) and `ChatBot` (the framework mount: renders the bot only when the app
 * config has `ai.chatbot`; the bot's chunk is loaded lazily, never without the config entry).
 *
 * ## CRITICAL: DO NOT USE DYNAMIC IMPORTS for the hook
 * @see useStripeBillingSafe.ts for why the safe hook needs a sync import (Rules of Hooks).
 *
 * @see docs/development/GRACEFUL_DEGRADATION.md
 * @version 0.1.0
 * @since 0.3.11
 * @author AMBROISE PARK Consulting
 */

import { lazy, Suspense } from 'react';

import * as aiModule from '@donotdev/ai';
import type { ChatbotAPI } from '@donotdev/core';
import { DEGRADED_CHATBOT_API, useAIConfig } from '@donotdev/core';

// Check if the real hook exists (undefined when the bundler aliased @donotdev/ai to an empty module)
const realUseChatbot:
  | (<K extends keyof ChatbotAPI>(key: K) => ChatbotAPI[K])
  | undefined = aiModule?.useChatbot;

/**
 * Stub that returns degraded chatbot values.
 * Used when @donotdev/ai is not installed.
 */
function useChatbotStub<K extends keyof ChatbotAPI>(key: K): ChatbotAPI[K] {
  return DEGRADED_CHATBOT_API[key];
}

/**
 * Safe wrapper for the bot's hook.
 *
 * - `@donotdev/ai` installed → the real hook (degraded values itself without `appConfig.ai.chatbot`)
 * - Not installed → degraded values (`status: 'degraded'`, `isAvailable: false`, no-op actions)
 *
 * @param key - Property name of the bot's API
 * @returns The API value, or its degraded value
 *
 * @example
 * ```typescript
 * const openChat = useChatbotSafe('open');
 * const available = useChatbotSafe('isAvailable');
 * ```
 */
export function useChatbotSafe<K extends keyof ChatbotAPI>(
  key: K
): ChatbotAPI[K] {
  if (realUseChatbot) return realUseChatbot(key);
  return useChatbotStub(key);
}

/**
 * Check if the bot's package is available (for conditional UI rendering). Installed is not
 * configured: the bot runs only with `appConfig.ai.chatbot`.
 */
export const isChatbotAvailable = typeof realUseChatbot === 'function';

// Null fallback for a lazy component whose module fails to load.
const NullFallback = () => null;

// The bot's chunk (engine, widget, CRUD reads): loaded only when the config asks for the bot.
const LazyChatBot = isChatbotAvailable
  ? lazy(() =>
      import('@donotdev/ai/chatbot/react')
        .then((m) => ({ default: m.ChatBot }))
        .catch((): { default: typeof NullFallback } => ({
          default: NullFallback,
        }))
    )
  : NullFallback;

/**
 * The app's bot, mounted by the framework layouts (Vite `RootLayout`, Next
 * `NextJsAppProviders`). Renders nothing, and loads no chunk, without `appConfig.ai.chatbot`, with
 * `ui: 'none'`, or without `@donotdev/ai`; else the bot (`ChatBot` of `@donotdev/ai`), lazily.
 *
 * @returns The bot, or nothing
 */
export function ChatBot() {
  const chatbot = useAIConfig()?.chatbot;
  if (!isChatbotAvailable || !chatbot || chatbot.ui === 'none') return null;
  return (
    <Suspense fallback={null}>
      <LazyChatBot />
    </Suspense>
  );
}
