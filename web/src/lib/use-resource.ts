'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api';

export type ResourceStatus = 'loading' | 'success' | 'error' | 'forbidden' | 'notfound';

interface ResourceState<T> {
  status: ResourceStatus;
  data: T | null;
  error: string;
}

export function useResource<T>(loader: () => Promise<T>, enabled = true) {
  const [state, setState] = useState<ResourceState<T>>({
    status: 'loading',
    data: null,
    error: '',
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loader()
      .then((data) => {
        if (active) setState({ status: 'success', data, error: '' });
      })
      .catch((e: unknown) => {
        if (!active) return;
        const status =
          e instanceof ApiError && e.status === 403
            ? 'forbidden'
            : e instanceof ApiError && e.status === 404
              ? 'notfound'
              : 'error';
        setState((prev) => ({
          status,
          data: prev.data,
          error: e instanceof ApiError ? e.message : 'Неизвестная ошибка',
        }));
      });
    return () => {
      active = false;
    };
  }, [loader, tick, enabled]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const reload = useCallback(() => {
    setState((prev) => ({ ...prev, status: 'loading' }));
    setTick((t) => t + 1);
  }, []);

  return { ...state, refresh, reload };
}
