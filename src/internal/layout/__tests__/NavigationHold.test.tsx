// @vitest-environment happy-dom
// packages/ui/src/internal/layout/__tests__/NavigationHold.test.tsx

/**
 * An in-app navigation (a transition) keeps the current page until the next one has its first
 * reads, dependent ones included; a failed read does not hold it, nor does a page opened
 * without a navigation in progress (back, first load).
 */

import { act, startTransition, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { useNavigationStore, useQuery } from '@donotdev/core';

import { NavigationHold } from '../NavigationHold';

/** A read settled by the test. */
function deferred() {
  let resolve!: (value: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let product = deferred();
let brand = deferred();
let go: (path: string) => void;
let root: Root;
let host: HTMLElement;

let reportReads = 0;

/** A report (`useReport`: nothing kept in the cache once unused) next to a slower read. */
function ReportPage() {
  useQuery({ queryKey: ['slower'], queryFn: () => brand.promise, retry: false });
  const report = useQuery({
    queryKey: ['report'],
    queryFn: () => {
      reportReads += 1;
      return product.promise;
    },
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });
  if (report.error) return <p>failed</p>;
  return <p>{report.data ?? 'loading'}</p>;
}

/** Lets the cache drop what nothing uses (`gcTime: 0` is a timer). */
const cacheSweep = () => act(async () => new Promise<void>((done) => setTimeout(done, 20)));

/** As the shop's product page: a read, another one that needs it, a loading state of its own. */
function ProductPage() {
  const first = useQuery({ queryKey: ['product'], queryFn: () => product.promise, retry: false });
  const second = useQuery({
    queryKey: ['brand', first.data],
    queryFn: () => brand.promise,
    enabled: first.data !== undefined,
    retry: false,
  });
  if (!first.data || !second.data) return <p>loading</p>;
  return <p>{`${first.data} ${second.data}`}</p>;
}

function App() {
  const [path, setPath] = useState('/');
  go = (next) => startTransition(() => setPath(next));
  return (
    <>
      {path === '/' && <p>home</p>}
      {path === '/p' && <ProductPage />}
      {path === '/report' && <ReportPage />}
      <NavigationHold route={path} />
    </>
  );
}

beforeEach(async () => {
  product = deferred();
  brand = deferred();
  reportReads = 0;
  useNavigationStore.getState().endNavigation();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>
    )
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it('keeps the current page until the next one has every read', async () => {
  await act(async () => {
    useNavigationStore.getState().startNavigation('/p', '/');
    go('/p');
  });
  expect(host.textContent).toBe('home');
  await act(async () => product.resolve('serum'));
  expect(host.textContent).toBe('home');
  await act(async () => brand.resolve('sohee'));
  expect(host.textContent).toBe('serum sohee');
});

it('a failed read ends the hold: the page shows its own state', async () => {
  await act(async () => {
    useNavigationStore.getState().startNavigation('/p', '/');
    go('/p');
  });
  expect(host.textContent).toBe('home');
  await act(async () => product.reject(new Error('down')));
  expect(host.textContent).toBe('loading');
});

it('without a navigation in progress the page shows at once', async () => {
  await act(async () => go('/p'));
  expect(host.textContent).toBe('loading');
});

it.each([
  ['its rows', () => product.resolve('rows'), 'rows'],
  ['its error', () => product.reject(new Error('down')), 'failed'],
])('a report, never kept in the cache, opens with %s and is read once off screen', async (_, settle, shown) => {
  await act(async () => {
    useNavigationStore.getState().startNavigation('/report', '/');
    go('/report');
  });
  expect(host.textContent).toBe('home');
  expect(reportReads).toBe(1);
  await act(async () => settle());
  await cacheSweep();
  expect(host.textContent).toBe('home');
  await act(async () => brand.resolve('slower'));
  await cacheSweep();
  expect(host.textContent).toBe(shown);
  // Off screen, then the report's own read on mount
  expect(reportReads).toBe(2);
});
