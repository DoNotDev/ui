'use client';
// packages/ui/src/ai/CapabilityScreens.tsx

/**
 * @fileoverview The capability screens' provider: what this caller may use now, and the calls
 * @description One `ai/list` (with the cards' output schemas) for the screens under it, read
 * through the framework query layer (`useQuery`, key `['ai-capability', function, user, language,
 * 'list']`): on mount and again on every user or language change (the server's adoption rule
 * decides the context). The screens show only the capabilities it lists for this caller (gating
 * is the server's `when`; the browser evaluates none). Every call goes through the chatbot store's
 * transport to the capability endpoint, never to a table. A signed-in caller's calls name no
 * context: they are not chat turns (the server logs none). A guest is known by its context alone:
 * its calls name the listed one. The screens' reads are cached under the same key prefix
 * (`'read'`), and a completed write invalidates them. While the first list loads, the overlay
 * spinner; a failed list, the CRUD load error with a retry. Without `@donotdev/ai` the
 * framework's disabled-feature notice; without the `ai` function (the list answers not-found)
 * the translated not-configured notice.
 *
 * @version 0.2.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { createContext, useContext, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';

import { Alert, Spinner } from '@donotdev/components';
import { DoNotDevError, ERROR_CODES, useQuery, useTranslation } from '@donotdev/core';
import type { CapabilityCard, CapabilityResult, ListResult } from '@donotdev/core';

import FeatureDisabled from '../components/common/FeatureDisabled';
import { CrudLoadError } from '../crud/components/CrudLoadError';
import { useAuthSafe } from '../utils/useAuthSafe';
import { createCallableTransport, isAIModuleAvailable } from './aiImports';

/** First element of every capability screen query key. */
const CAPABILITY_QUERY = 'ai-capability';

/** What the screens under a {@link CapabilityScreens} read. */
export interface CapabilityScreensValue {
  /** The card of a capability this caller may use now, or undefined (not listed: not shown). */
  card(name: string): CapabilityCard | undefined;
  /**
   * Calls a capability (outside the chat: a guest's in its listed context), in the UI language. A writing capability takes the
   * idempotency key of the press. Rejects with the callable provider's `DoNotDevError`.
   */
  call(
    name: string,
    args: Readonly<Record<string, unknown>>,
    idempotencyKey?: string
  ): Promise<CapabilityResult>;
}

/** The provider's value and the key prefix of its screens' queries (function, user, language). */
interface CapabilityScreensScope {
  value: CapabilityScreensValue;
  queryKey: readonly unknown[];
}

const CapabilityScreensContext = createContext<CapabilityScreensScope | null>(null);

function useScope(): CapabilityScreensScope {
  const scope = useContext(CapabilityScreensContext);
  if (!scope) throw new Error('[ui] A capability screen renders inside <CapabilityScreens>');
  return scope;
}

/**
 * The listed capabilities and the call, for a capability screen.
 *
 * @returns The provider's value
 * @throws {Error} Outside a {@link CapabilityScreens}
 */
export function useCapabilityScreens(): CapabilityScreensValue {
  return useScope().value;
}

/**
 * The key of a capability screen's read: one query per capability, arguments and pages read, under
 * the provider's prefix (`[...prefix, 'read']` is what a write invalidates). Internal to the
 * screens (not exported by the package).
 *
 * @returns The prefix of the screens' read keys, `['ai-capability', function, user, language, 'read']`
 * @throws {Error} Outside a {@link CapabilityScreens}
 */
export function useCapabilityReadKey(): readonly unknown[] {
  return [...useScope().queryKey, 'read'];
}

/** Props of {@link CapabilityScreens}. */
export interface CapabilityScreensProps {
  /** The deployed function (default: the transport's, `AI_ROUTE.FUNCTION`). */
  functionName?: string;
  children: ReactNode;
}

/**
 * Reads what this caller may use now (`ai/list`) for the capability screens under it.
 *
 * @example
 * ```tsx
 * <CapabilityScreens>
 *   <CapabilityScreen name="orders" />
 * </CapabilityScreens>
 * ```
 *
 * @param props - Function name, the screens
 * @returns The screens once listed, the overlay spinner while the first list loads, the CRUD
 *   load error with a retry, the disabled-feature notice without `@donotdev/ai`, or the
 *   not-configured notice without the `ai` function
 */
export function CapabilityScreens(props: CapabilityScreensProps) {
  if (!isAIModuleAvailable) return <AIUnavailable />;
  return <ListedCapabilities {...props} />;
}

function AIUnavailable() {
  const { t } = useTranslation('ai');
  return (
    <FeatureDisabled
      featureName={t('chatbotAdmin.unavailable.feature')}
      description={t('chatbotAdmin.unavailable.description')}
    />
  );
}

function ListedCapabilities({ functionName, children }: CapabilityScreensProps) {
  const { t, language } = useTranslation('ai');
  const userId = useAuthSafe('user')?.id ?? null;
  // why: isAIModuleAvailable guarantees the factory (checked by the parent)
  const client = useMemo(() => createCallableTransport!(functionName), [functionName]);
  // The context is resumed from one list to the next; the server decides (adoption)
  const contextId = useRef<string | null>(null);
  const queryKey = [CAPABILITY_QUERY, functionName ?? null, userId, language] as const;

  const list = useQuery<ListResult | null>({
    queryKey: [...queryKey, 'list'],
    // null: the `ai` function is not there (not-found), a final answer, not an error
    queryFn: async () => {
      try {
        const result = await client.list({ contextId: contextId.current, language, outputSchemas: true });
        contextId.current = result.contextId;
        return result;
      } catch (error) {
        if (error instanceof DoNotDevError && error.code === ERROR_CODES.NOT_FOUND) return null;
        throw error;
      }
    },
    // what this caller may use now: read on every mount (the cached list shows meanwhile)
    refetchOnMount: 'always',
  });

  if (list.isLoading) return <Spinner overlay />;
  if (list.error) {
    return (
      <CrudLoadError
        error={list.error}
        entity={t('chatbotAdmin.capabilityList')}
        onRetry={() => list.refetch()}
      />
    );
  }
  if (!list.data) {
    return (
      <Alert
        variant="error"
        title={t('chatbotAdmin.notConfigured.title')}
        description={t('chatbotAdmin.notConfigured.description')}
      />
    );
  }
  const listed = list.data;
  const value: CapabilityScreensValue = {
    card: (name) => listed.capabilities.find((c) => c.name === name && !c.browser),
    call: (name, args, idempotencyKey) => {
      // a guest's calls name the listed context; a signed-in caller's none (not chat turns)
      const context = userId === null ? { contextId: listed.contextId } : {};
      return client.call(name, { ...context, language, arguments: args }, idempotencyKey);
    },
  };
  return (
    <CapabilityScreensContext.Provider value={{ value, queryKey }}>{children}</CapabilityScreensContext.Provider>
  );
}
