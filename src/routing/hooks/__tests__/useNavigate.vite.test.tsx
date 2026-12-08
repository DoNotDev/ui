// packages/ui/src/routing/hooks/__tests__/useNavigate.vite.test.tsx

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const routerNavigate = vi.hoisted(() => vi.fn());
const startNavigation = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', () => ({ useNavigate: () => routerNavigate }));
vi.mock('../useRoutePath.vite', () => ({ useRoutePath: () => '/current' }));
vi.mock('@donotdev/core', () => {
  const navigationState = { startNavigation, inAppHistory: true };
  const useNavigationStore = Object.assign(
    (select: (s: typeof navigationState) => unknown) => select(navigationState),
    { getState: () => navigationState }
  );
  return {
    isClient: () => true,
    useNavigationStore,
    useOverlayStore: (select: (s: { closeAll: () => void }) => unknown) =>
      select({ closeAll: () => {} }),
  };
});

import { useNavigate } from '../useNavigate.vite';

beforeEach(() => {
  routerNavigate.mockReset();
  startNavigation.mockReset();
});

describe('useNavigate (Vite, React Router)', () => {
  it('maps replace and preserveScroll to React Router replace and preventScrollReset', () => {
    const navigate = renderHook(() => useNavigate()).result.current;
    navigate('/produits?page=2', { replace: true, preserveScroll: true });
    expect(routerNavigate).toHaveBeenCalledWith('/produits?page=2', {
      replace: true,
      preventScrollReset: true,
    });
    expect(startNavigation).toHaveBeenCalledWith('/produits?page=2', '/current');
  });

  it('without options: a plain push that lets the scroll reset', () => {
    renderHook(() => useNavigate()).result.current('/produits');
    expect(routerNavigate).toHaveBeenCalledWith('/produits', {
      replace: undefined,
      preventScrollReset: undefined,
    });
  });
});
