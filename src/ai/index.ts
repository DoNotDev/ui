// packages/ui/src/ai/index.ts

/**
 * @fileoverview Capability screens
 * @description One generic screen for any capability (built-in or the app's): its schemas
 * mapped onto the framework's field types and rendered by the CRUD renderers, its data through
 * the `ai` function's capability endpoint (needs `@donotdev/ai`).
 *
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

export { CapabilityScreens, useCapabilityScreens } from './CapabilityScreens';
export type { CapabilityScreensProps, CapabilityScreensValue } from './CapabilityScreens';
export { CapabilityScreen } from './CapabilityScreen';
export type { CapabilityLink, CapabilityScreenProps } from './CapabilityScreen';
