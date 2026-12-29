// What an allocation range counts in: the department's charts of one system or disease and level.
// dept.diseases: [{ key, name, pools: { <level>: charts } }] from the allocation APIs, "all" first.
// levels: [{ key, label }], "all" first.
const NO_POOLS = {};

export const diseaseIn = (dept, key) => (dept.diseases || []).find((d) => d.key === key);
export const poolsOf = (dept, disease) => (diseaseIn(dept, disease) || {}).pools || NO_POOLS;

// System + disease choices with the charts each one has at this level.
export const diseaseChoices = (dept, level) => (dept.diseases || []).map(({ pools, ...d }) => ({ ...d, count: pools[level] || 0 }));

// A row nobody has filled in yet: every chart.
export const emptyRange = (dept, levels) => ({ from: '', to: '', level: (levels[0] || {}).key, disease: ((dept.diseases || [])[0] || {}).key });

// "beginner Heart Failure", '' for every chart.
export const subsetName = (dept, levels, { level, disease }) => {
  const nth = levels.findIndex((l) => l.key === level);
  const sick = (dept.diseases || []).findIndex((d) => d.key === disease);
  return [nth > 0 && levels[nth].label.toLowerCase(), sick > 0 && dept.diseases[sick].name].filter(Boolean).join(' ');
};
