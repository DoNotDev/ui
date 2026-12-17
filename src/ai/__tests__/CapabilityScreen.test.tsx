// @vitest-environment happy-dom
// packages/ui/src/ai/__tests__/CapabilityScreen.test.tsx

/**
 * @fileoverview The generated capability screen over a fake transport
 * @description Gating by `list`, a paged list (« Load more » sends `startAfter`, rows appended),
 * a row's link opening the write screen with its fixed field, one idempotency key per press
 * (kept when no server answered), the server's issues as the form's error, a completed write
 * reading the screens again, a failed read as the CRUD load error with its retry (a failed « Load
 * more » keeps the rows already read). Reads go
 * through a real query client. The CRUD renderers and the components are stubs: their own tests
 * cover them.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DoNotDevError } from '@donotdev/core';
import type { CapabilityCard, CapabilityResult, ListResult } from '@donotdev/core';

import { CapabilityScreen } from '../CapabilityScreen';
import { CapabilityScreens } from '../CapabilityScreens';

const fake = vi.hoisted(() => ({
  list: vi.fn(),
  call: vi.fn(),
  /** Form values by entity name, sent on the stub form's submit. */
  values: {} as Record<string, Record<string, unknown>>,
  /** The signed-in user, null for a guest. */
  user: null as { id: string } | null,
}));

vi.mock('../aiImports', () => ({
  isAIModuleAvailable: true,
  createCallableTransport: () => ({ list: fake.list, call: fake.call, route: vi.fn() }),
}));
vi.mock('@donotdev/core', async (orig) => ({
  ...(await orig<object>()),
  useTranslation: () => ({ t: (key: string) => key, language: 'en' }),
}));
vi.mock('../../utils/useAuthSafe', () => ({ useAuthSafe: () => fake.user }));
vi.mock('../../components/common/FeatureDisabled', () => ({ default: () => <p>disabled</p> }));
vi.mock('../../crud/components/EntityList', () => ({ entityColumns: () => [] }));
vi.mock('../../crud/components/EntityDisplayRenderer', () => ({
  EntityDisplayRenderer: ({ preview }: { preview: unknown }) => <p>{`record:${JSON.stringify(preview)}`}</p>,
}));
vi.mock('../../crud/components/EntityFormRenderer', () => ({
  EntityFormRenderer: function Form({
    entity,
    onSubmit,
    defaultValues,
  }: {
    entity: { name: string };
    onSubmit: (values: Record<string, unknown>) => Promise<void>;
    defaultValues?: Record<string, unknown>;
  }) {
    const [error, setError] = useState('');
    return (
      <>
        <button
          onClick={() => {
            setError('');
            onSubmit({ ...defaultValues, ...fake.values[entity.name] }).catch((e: Error) => setError(e.message));
          }}
        >
          {`submit:${entity.name}`}
        </button>
        {error ? <p>{`error:${error}`}</p> : null}
      </>
    );
  },
}));
vi.mock('@donotdev/components', () => {
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Stack: Pass,
    Section: ({ title, children }: { title?: string; children?: ReactNode }) => (
      <section>
        <h2>{title}</h2>
        {children}
      </section>
    ),
    Text: Pass,
    Spinner: () => <p>loading</p>,
    Alert: ({ title, children }: { title: string; children?: ReactNode }) => (
      <div>
        <p>{`alert:${title}`}</p>
        {children}
      </div>
    ),
    Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
      <button onClick={onClick}>{children}</button>
    ),
    Sheet: ({ title, children }: { title: string; children?: ReactNode }) => (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ),
    DataTable: ({ data, onRowOpen }: { data: { id: string }[]; onRowOpen?: (row: { id: string }) => void }) => (
      <ul>
        {data.map((row) => (
          <li key={row.id}>
            {`row:${JSON.stringify(row)}`}
            {onRowOpen ? <button onClick={() => onRowOpen(row)}>{`open:${row.id}`}</button> : null}
          </li>
        ))}
      </ul>
    ),
  };
});

const reports: CapabilityCard = {
  name: 'reports',
  title: 'Reports',
  inputSchema: {
    type: 'object',
    properties: { limit: { type: 'integer' }, startAfter: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
  },
  outputSchema: {
    type: 'object',
    properties: {
      reports: { type: 'array', items: { type: 'object', properties: { reportId: { type: 'string' }, text: { type: 'string' } } } },
      hasMore: { type: 'boolean' },
      lastVisible: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    },
  },
  annotations: { readOnlyHint: true },
  fill: {},
};
const reportReply: CapabilityCard = {
  name: 'reportReply',
  title: 'Reply',
  inputSchema: {
    type: 'object',
    properties: { reportId: { type: 'string' }, text: { type: 'string', maxLength: 4000 } },
    required: ['reportId', 'text'],
  },
  outputSchema: { type: 'object', properties: {} },
  annotations: { readOnlyHint: false },
  fill: {},
};

const listed = (capabilities: CapabilityCard[]): ListResult => ({
  contextId: 'ctx-1',
  capabilities,
  welcome: { text: '', actions: [] },
  typing: false,
  settings: {} as ListResult['settings'],
});
const complete = (structuredContent: unknown): CapabilityResult => ({ resultType: 'complete', structuredContent });
const page = (rows: { reportId: string; text: string }[], lastVisible: string | null) =>
  complete({ reports: rows, hasMore: lastVisible !== null, lastVisible });

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CapabilityScreens>
        <CapabilityScreen name="reports" rowActions={[{ name: 'reportReply', fixed: ['reportId'] }]} />
        <CapabilityScreen name="approvals" />
      </CapabilityScreens>
    </QueryClientProvider>
  );

beforeEach(() => {
  fake.list.mockReset();
  fake.call.mockReset();
  fake.values = {};
  fake.user = null;
});
afterEach(cleanup);

describe('CapabilityScreen', () => {
  it('shows only what list returns; a list page by page, « Load more » sends startAfter', async () => {
    fake.list.mockResolvedValue(listed([reports, reportReply]));
    fake.call
      .mockResolvedValueOnce(page([{ reportId: 'r1', text: 'Broken' }], 'r1'))
      .mockResolvedValueOnce(page([{ reportId: 'r2', text: 'Late' }], null));
    renderScreen();

    expect(await screen.findByText(/^row:.*r1/)).toBeTruthy();
    expect(fake.list).toHaveBeenCalledWith({ contextId: null, language: 'en', outputSchemas: true });
    // approvals not listed for this caller: no screen
    expect(screen.queryByText('approvals')).toBeNull();
    expect(fake.call).toHaveBeenCalledWith('reports', { contextId: 'ctx-1', language: 'en', arguments: {} }, undefined);

    fireEvent.click(screen.getByText('chatbotAdmin.more'));
    // the rows read so far stay while the next page loads
    expect(screen.getByText(/^row:.*r1/)).toBeTruthy();
    expect(await screen.findByText(/^row:.*r2/)).toBeTruthy();
    expect(screen.getByText(/^row:.*r1/)).toBeTruthy();
    expect(fake.call).toHaveBeenLastCalledWith(
      'reports',
      { contextId: 'ctx-1', language: 'en', arguments: { startAfter: 'r1' } },
      undefined
    );
    expect(screen.queryByText('chatbotAdmin.more')).toBeNull();
    expect(fake.call).toHaveBeenCalledTimes(2);
  });

  it('a failed read: the CRUD load error, its retry reads again', async () => {
    fake.list.mockResolvedValue(listed([reports]));
    // the query layer retries a failed read once before showing the error
    fake.call.mockResolvedValue({ resultType: 'complete', isError: true, issues: [{ message: 'Down' }] });
    renderScreen();
    expect(await screen.findByText('alert:errors.fetchFailed', {}, { timeout: 4000 })).toBeTruthy();

    fake.call.mockResolvedValue(page([{ reportId: 'r1', text: 'Broken' }], null));
    fireEvent.click(screen.getByText('routeError.tryAgain'));
    expect(await screen.findByText(/^row:.*r1/)).toBeTruthy();
    expect(screen.queryByText('alert:errors.fetchFailed')).toBeNull();
  }, 8000);

  it('a failed « Load more »: the rows already read stay with the error, its retry reads the page again', async () => {
    fake.list.mockResolvedValue(listed([reports]));
    fake.call
      .mockResolvedValueOnce(page([{ reportId: 'r1', text: 'Broken' }], 'r1'))
      .mockResolvedValue({ resultType: 'complete', isError: true, issues: [{ message: 'Down' }] });
    renderScreen();
    expect(await screen.findByText(/^row:.*r1/)).toBeTruthy();

    fireEvent.click(screen.getByText('chatbotAdmin.more'));
    expect(await screen.findByText('alert:errors.fetchFailed', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText(/^row:.*r1/)).toBeTruthy();
    // no second « Load more » over a failed page: the retry reads it
    expect(screen.queryByText('chatbotAdmin.more')).toBeNull();

    fake.call.mockResolvedValue(page([{ reportId: 'r2', text: 'Late' }], null));
    fireEvent.click(screen.getByText('routeError.tryAgain'));
    expect(await screen.findByText(/^row:.*r2/)).toBeTruthy();
    expect(screen.getByText(/^row:.*r1/)).toBeTruthy();
    expect(screen.queryByText('alert:errors.fetchFailed')).toBeNull();
  }, 8000);

  it('signed in: calls name no context (not chat turns); not configured: the notice', async () => {
    fake.user = { id: 'admin-1' };
    fake.list.mockResolvedValue(listed([reports]));
    fake.call.mockResolvedValueOnce(page([], null));
    renderScreen();
    await waitFor(() => expect(fake.call).toHaveBeenCalledTimes(1));
    expect(fake.call).toHaveBeenCalledWith('reports', { language: 'en', arguments: {} }, undefined);
    cleanup();

    fake.list.mockRejectedValue(new DoNotDevError('No ai function', 'not-found', { details: { status: 404 } }));
    renderScreen();
    expect(await screen.findByText('alert:chatbotAdmin.notConfigured.title')).toBeTruthy();
  });

  it('a row link: its fixed field from the row, one key per press, kept when no server answered', async () => {
    fake.list.mockResolvedValue(listed([reports, reportReply]));
    fake.call.mockResolvedValueOnce(page([{ reportId: 'r1', text: 'Broken' }], null));
    renderScreen();
    fireEvent.click(await screen.findByText('open:0'));
    fireEvent.click(screen.getByText('Reply'));
    fake.values['capability-reportReply-input'] = { cap_text: 'Thanks' };

    // no server answered: the next press is the same press (same key)
    fake.call.mockRejectedValueOnce(new DoNotDevError('offline', 'unavailable'));
    fireEvent.click(screen.getByText('submit:capability-reportReply-input'));
    expect(await screen.findByText('error:chatbotAdmin.failed')).toBeTruthy();
    const first = fake.call.mock.calls.at(-1)!;
    expect(first[1]).toEqual({ contextId: 'ctx-1', language: 'en', arguments: { reportId: 'r1', text: 'Thanks' } });
    expect(typeof first[2]).toBe('string');

    // the server's issues: the form's error; a server answered: the next press has a new key
    fake.call.mockResolvedValueOnce({ resultType: 'complete', isError: true, issues: [{ path: 'text', message: 'Too short' }] });
    fireEvent.click(screen.getByText('submit:capability-reportReply-input'));
    expect(await screen.findByText('error:text: Too short')).toBeTruthy();
    const second = fake.call.mock.calls.at(-1)!;
    expect(second[2]).toBe(first[2]);

    fake.call.mockResolvedValueOnce(complete({})).mockResolvedValueOnce(page([], null));
    fireEvent.click(screen.getByText('submit:capability-reportReply-input'));
    await waitFor(() => expect(fake.call.mock.calls.at(-2)![0]).toBe('reportReply'));
    expect(fake.call.mock.calls.at(-2)![2]).not.toBe(first[2]);
    // done: the sheet closes and the list is read again
    expect(fake.call.mock.calls.at(-1)![0]).toBe('reports');
  });
});
