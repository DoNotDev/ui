// packages/ui/src/ai/aiImports.ts

/**
 * @fileoverview Safe import hub for the @donotdev/ai capability transport
 * @description Single module-level import using the proven `import * as` pattern (as
 * `../crud/crudImports.ts`). When `@donotdev/ai` is not installed, the bundler aliases it to an
 * empty module: every extraction resolves to `undefined`. The decision is made once at module
 * load. The capability screens reach the server only through this transport: the chatbot
 * store's, the `ai` function's paths over the app's `callable` provider.
 *
 * @see ../crud/crudImports.ts — same pattern
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import * as chatbotModule from '@donotdev/ai/chatbot';

/** True when @donotdev/ai resolved with real exports. */
export const isAIModuleAvailable =
  typeof chatbotModule?.createCallableTransport === 'function';

/** The chatbot store's transport factory (`ai/list`, `ai/<capability>`), or undefined. */
export const createCallableTransport = chatbotModule?.createCallableTransport;
