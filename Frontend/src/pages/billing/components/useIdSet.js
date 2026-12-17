import { useCallback, useState } from 'react';

// A set of ids with toggle / setAll / clear (tick boxes, opened rows, opened sections).
export function useIdSet(initial = []) {
  const [ids, setIds] = useState(() => new Set(initial));
  const toggle = useCallback(
    (id) =>
      setIds((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    []
  );
  const setAll = useCallback((list) => setIds(new Set(list)), []);
  const clear = useCallback(() => setIds(new Set()), []);
  return { ids, toggle, setAll, clear };
}
