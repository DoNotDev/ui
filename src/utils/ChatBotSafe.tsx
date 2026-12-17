'use client';
// packages/ui/src/utils/ChatBotSafe.tsx

/**
 * @fileoverview ChatBot mount, safe
 * @description Renders the chatbot when @donotdev/ai is installed, nothing otherwise. Its own module, one import: a hub that imports several names of an optional package and also declares a local keeps the whole import statement (every name) in the first load under Turbopack.
 *
 * @version 0.1.0
 * @since 0.4.3
 * @author AMBROISE PARK Consulting
 */

import { ChatBotMount as AiChatBotMount } from '@donotdev/ai';

const ChatBotMount: typeof AiChatBotMount | undefined = AiChatBotMount;

/**
 * The app's bot, mounted by the framework layouts (Vite `RootLayout`, Next
 * `NextJsAppProviders`). Renders nothing, and loads nothing, without `appConfig.ai.chatbot`, with
 * `ui: 'none'`, or without `@donotdev/ai`; else the bot (`@donotdev/ai`), loaded once the page is
 * done loading, then its launcher.
 *
 * @returns The bot and its launcher, or nothing
 */
export function ChatBot() {
  if (!ChatBotMount) return null;
  return <ChatBotMount />;
}
