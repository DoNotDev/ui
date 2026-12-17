'use client';
// packages/ui/src/utils/useCaller.ts

/**
 * @fileoverview The signed-in caller, as the client knows it
 * @description The one place the client builds its {@link Caller} from the auth state
 * (uid, role, tier). Forms, lists, displays and templates read field visibility,
 * editability and entity access for it (`useEntityForm({ caller })`, `callerMay`). UX
 * only: the CRUD service and the database enforce every rule for every caller.
 *
 * Memberships are not loaded on the client: `memberships` is empty, so a `tenantRole`
 * rule does not admit the caller here (the server reads them live).
 *
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { useMemo } from 'react';

import type { Caller } from '@donotdev/core';

import { useAuthSafe } from './useAuthSafe';

/**
 * The caller of the current session: uid, role and tier from the auth state; a guest
 * when signed out or without `@donotdev/auth`. Stable across renders while they hold.
 *
 * @param viewAs - A role to view as (View-As preview, the renderers' `viewerRole` prop): the
 *   session's caller with that role
 * @returns The caller
 *
 * @example
 * ```tsx
 * const caller = useCaller();
 * const form = useEntityForm(noteEntity, { operation: 'edit', defaultValues: note, caller });
 * ```
 *
 * @version 0.1.0
 * @since 0.5.0
 */
export function useCaller(viewAs?: string): Caller {
  const user = useAuthSafe('user');
  const sessionRole = useAuthSafe('userRole');
  const tier = useAuthSafe('userTier');
  const uid = user?.id ?? null;
  const role = viewAs ?? sessionRole;
  return useMemo(() => ({ uid, role, tier, memberships: [] }), [uid, role, tier]);
}
