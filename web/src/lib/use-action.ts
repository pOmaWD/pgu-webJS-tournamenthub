'use client';

import { useCallback, useRef, useState } from 'react';
import { ApiError } from './api';

export function useAction() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [conflict, setConflict] = useState(false);
  const busy = useRef(false);

  const run = useCallback(async (action: () => Promise<void>) => {
    if (busy.current) return false;
    busy.current = true;
    setSubmitting(true);
    setError(null);
    setFields({});
    setConflict(false);
    try {
      await action();
      return true;
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields ?? {});
        setConflict(e.status === 409);
      } else {
        setError('Неизвестная ошибка');
      }
      return false;
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setFields({});
    setConflict(false);
  }, []);

  return { run, submitting, error, fields, conflict, reset };
}
