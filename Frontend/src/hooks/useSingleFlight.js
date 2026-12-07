import { useCallback, useRef, useState } from 'react';

// Runs one async action at a time: clicks while it runs are ignored. The guard is a ref, so even two
// clicks in the same frame (before `busy` re-renders the button disabled) cannot both start it.
// const [run, busy] = useSingleFlight();  onClick={() => run(async () => { ... })}
export function useSingleFlight() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn) => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return [run, busy];
}
