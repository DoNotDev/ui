// packages/ui/src/utils/PasswordResetCallbackSafe.ts

/**
 * @fileoverview PasswordResetCallback, safe
 * @description The auth reset overlay when @donotdev/auth is installed, nothing otherwise. Its own
 * module, one import: a module importing several names of an optional package and declaring a
 * local keeps the whole import statement (every name) in the first load under Turbopack.
 *
 * @version 0.1.0
 * @since 0.4.3
 * @author AMBROISE PARK Consulting
 */

import { PasswordResetCallback as AuthPasswordResetCallback } from '@donotdev/auth';

/**
 * PasswordResetCallback - auto-overlay for password reset flow.
 * Renders nothing if @donotdev/auth not installed or no reset in progress.
 */
export const PasswordResetCallback =
  AuthPasswordResetCallback ?? (() => null);
