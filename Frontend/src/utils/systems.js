// Systems and diseases come in one list from the API: "all" first, then the systems ({ key: 'sys:…', isSystem }),
// then the diseases ({ key, system: 'sys:…' }). One value holds the choice: a disease, a whole system or "all".
export const systemsIn = (list = []) => list.filter((d) => d.isSystem);

// The system a value is in ('' = all systems).
export const systemOf = (list = [], value) => {
  const picked = list.find((d) => d.key === value);
  return !picked ? '' : picked.isSystem ? picked.key : picked.system || '';
};

// The disease choices inside a value's system: "all" (of that system), then its diseases.
export const diseasesFor = (list = [], value) => {
  const system = systemOf(list, value);
  const whole = list.find((d) => d.key === system);
  const [all, ...rest] = list;
  if (!all) return [];
  return [{ ...all, ...(whole && { key: whole.key, count: whole.count }) }, ...rest.filter((d) => !d.isSystem && (!system || d.system === system))];
};
