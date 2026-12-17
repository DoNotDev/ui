// packages/ui/src/utils/index.ts

/**
 * @fileoverview UI Utilities Barrel Exports
 * @description Barrel exports for UI utility functions. Provides centralized access to asset resolver and other UI utility functions.
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

export * from './assetResolver';
export * from './useAuthSafe';
export * from './useCaller';
export * from './useFormStoreSafe';
export * from './useAuthVisibility';
export * from './useStripeBillingSafe';
export * from './useChatbotSafe';
export * from './useBillingVisibility';

export * from './useCrudSafe';
export * from './useOAuthSafe';
export * from './tList';
export * from './sanitizeSvg';
// Entity-derived SEO lives in @donotdev/utils (server-safe: also used by the generated
// llms.txt route and Next entity pages); re-exported here for existing imports.
export { buildProductJsonLd, deriveEntitySeo } from '@donotdev/core';
export type { EntitySeo, EntitySeoRecord } from '@donotdev/core';
