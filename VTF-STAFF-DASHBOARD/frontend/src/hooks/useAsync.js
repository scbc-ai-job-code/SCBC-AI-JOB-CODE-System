import { useCallback, useEffect, useRef, useState } from 'react';

export default function useAsync(fn, deps = []) {
  const [state, set] = useState({ data: null, loading: true, error: '' });
  const n = useRef(0);
  const run = useCallback(() => {
    const id = ++n.current;
    set((s) => ({ ...s, loading: true, error: '' }));
    fn().then((data) => id === n.current && set({ data, loading: false, error: '' }))
      .catch((e) => id === n.current && set({ data: null, loading: false, error: e.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}
