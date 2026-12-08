import { useEffect, useRef, useState } from 'react'
import { api, message } from './api'

export function useRequest<T>() {
  const current = useRef<AbortController | null>(null);
  const [result, setResult] = useState<T>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => current.current?.abort(), []);

  function clear() {
    current.current?.abort();
    current.current = null;
    setResult(undefined);
    setError('');
    setBusy(false);
  }

  async function run(path: string, data?: object) {
    clear();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    try {
      const response = await api<T>(path, data, controller.signal);
      if (controller.signal.aborted) return;
      setResult(response);
      return response;
    } catch (err) {
      if (!controller.signal.aborted) setError(message(err));
    } finally {
      if (!controller.signal.aborted) {
        current.current = null;
        setBusy(false);
      }
    }
  }

  return { result, busy, error, clear, run };
}
