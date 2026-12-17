'use client';
// packages/ui/src/utils/useChatbotSafe.tsx

/**
 * @fileoverview Safe useChatbot wrapper and the config-gated bot mount
 * @description The app's bot when `@donotdev/ai` is installed, degraded when it is not:
 * `useChatbotSafe(key)` (the bot's API or `DEGRADED_CHATBOT_API`), `isChatbotAvailable` (the
 * package is installed) and `ChatBot` (the framework mount: renders the bot only when the app
 * config has `ai.chatbot`: the bot's chunk loads after the page, then its launcher shows).
 *
 * ## CRITICAL: DO NOT USE DYNAMIC IMPORTS for the hook
 * @see useStripeBillingSafe.ts for why the safe hook needs a sync import (Rules of Hooks).
 *
 * @see docs/development/GRACEFUL_DEGRADATION.md
 * @version 0.1.0
 * @since 0.3.11
 * @author AMBROISE PARK Consulting
 */

import { useChatbot } from '@donotdev/ai';
import type { ChatbotAPI } from '@donotdev/core';
import { DEGRADED_CHATBOT_API } from '@donotdev/core';

// Named import, never a namespace (it keeps the whole ai barrel in every first load). Undefined when @donotdev/ai is not installed
const realUseChatbot:
  | (<K extends keyof ChatbotAPI>(key: K) => ChatbotAPI[K])
  | undefined = useChatbot;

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

// The framework mount: its own module (ChatBotSafe.tsx), one import per module of an optional package.

export { ChatBot } from './ChatBotSafe';
