'use client';
// packages/ui/src/ai/CapabilityScreens.tsx

/**
 * @fileoverview The capability screens' provider: what this caller may use now, and the calls
 * @description One `ai/list` (with the cards' output schemas) for the screens under it, read on mount and again on every user or
 * language change (the server's adoption rule decides the context): the screens show only the
 * capabilities it lists for this caller (gating is the server's `when`; the browser evaluates
 * none). Every call goes through the chatbot store's transport to the capability endpoint, never
 * to a table. A signed-in caller's calls name no context: they are not chat turns (the server logs
 * none, so the admin's own screens never show up in the conversations or the statistics). A
 * guest is known by its context alone: its calls name the listed one. Without `@donotdev/ai` the
 * framework's disabled-feature notice; without the `ai` function (the list answers not-found)
 * the translated not-configured notice.
 *
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { Alert, Button, Spinner, Stack, Text } from '@donotdev/components';
import { DoNotDevError, ERROR_CODES, useTranslation } from '@donotdev/core';
import type { CapabilityCard, CapabilityResult, ListResult } from '@donotdev/core';

import FeatureDisabled from '../components/common/FeatureDisabled';
import { useAuthSafe } from '../utils/useAuthSafe';
import { createCallableTransport, isAIModuleAvailable } from './aiImports';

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

const CapabilityScreensContext = createContext<CapabilityScreensValue | null>(null);

/**
 * The listed capabilities and the call, for a capability screen.
 *
 * @returns The provider's value
 * @throws {Error} Outside a {@link CapabilityScreens}
 */
export function useCapabilityScreens(): CapabilityScreensValue {
  const value = useContext(CapabilityScreensContext);
  if (!value) throw new Error('[ui] A capability screen renders inside <CapabilityScreens>');
  return value;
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
 *   <CapabilityScreen name="reports" rowActions={[{ name: 'reportReply', fixed: ['reportId'] }]} />
 * </CapabilityScreens>
 * ```
 *
 * @param props - Function name, the screens
 * @returns The screens once listed, a spinner, the read error with a retry, or the
 *   disabled-feature notice without `@donotdev/ai`, the not-configured notice without the `ai`
 *   function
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
  const transport = useMemo(() => createCallableTransport!(functionName), [functionName]);
  // The context is resumed from one list to the next; the server decides (adoption)
  const contextId = useRef<string | null>(null);
  const [list, setList] = useState<ListResult | null>(null);
  // why the list failed: the ai function is not there (`notConfigured`), or another error
  const [failed, setFailed] = useState<'notConfigured' | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setList(null);
    setFailed(null);
    transport.list({ contextId: contextId.current, language, outputSchemas: true }).then(
      (result) => {
        if (!current) return;
        contextId.current = result.contextId;
        setList(result);
      },
      (error: unknown) => {
        if (!current) return;
        const missing = error instanceof DoNotDevError && error.code === ERROR_CODES.NOT_FOUND;
        setFailed(missing ? 'notConfigured' : 'error');
      }
    );
    return () => {
      current = false;
    };
  }, [transport, language, userId, attempt]);

  const call = useCallback<CapabilityScreensValue['call']>(
    (name, args, idempotencyKey) => {
      // why: a screen renders only once listed: the context is set
      const context = userId === null ? { contextId: contextId.current! } : {};
      return transport.call(name, { ...context, language, arguments: args }, idempotencyKey);
    },
    [transport, language, userId]
  );

  const value = useMemo<CapabilityScreensValue | null>(
    () =>
      list && {
        card: (name) => list.capabilities.find((c) => c.name === name && !c.browser),
        call,
      },
    [list, call]
  );

  if (failed === 'notConfigured') {
    return (
      <Alert
        variant="error"
        title={t('chatbotAdmin.notConfigured.title')}
        description={t('chatbotAdmin.notConfigured.description')}
      />
    );
  }
  if (failed) {
    return (
      <Stack gap="tight" align="start">
        <Text variant="muted">{t('chatbotAdmin.error')}</Text>
        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          {t('chatbotAdmin.retry')}
        </Button>
      </Stack>
    );
  }
  if (!value) return <Spinner />;
  return (
    <CapabilityScreensContext.Provider value={value}>{children}</CapabilityScreensContext.Provider>
  );
}
