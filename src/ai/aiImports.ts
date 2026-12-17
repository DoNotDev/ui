// packages/ui/src/ai/aiImports.ts

/**
 * @fileoverview Safe import hub for the @donotdev/ai capability transport
 * @description Single module-level NAMED import (as `../crud/crudImports.ts`; never a namespace,
 * which keeps the whole package in every first load). When `@donotdev/ai` is not installed, the
 * bundler resolves it to a module whose names are `undefined`. The decision is made once at module
 * load. The capability screens reach the server only through this transport: the chatbot
 * store's, the `ai` function's paths over the app's `callable` provider.
 *
 * @see ../crud/crudImports.ts — same pattern
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { createCallableTransport as chatbotCreateCallableTransport } from '@donotdev/ai/chatbot';

/** True when @donotdev/ai resolved with real exports. */
export const isAIModuleAvailable =
  typeof chatbotCreateCallableTransport === 'function';

/** The chatbot store's transport factory (`ai/list`, `ai/<capability>`), or undefined. */
export const createCallableTransport = chatbotCreateCallableTransport;
