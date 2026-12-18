// Search Claim Values: every value the claim screens show, with where it sits (tab + key).
const add = (list, tab, key, label, value) => value !== '' && value != null && list.push({ tab, key, label, value: String(value) });

export const claimValues = (claim, meta) => {
  const out = [];
  const t = meta.claimEdit.text;
  add(out, 'summary', 'invoice', t.invoice.replace(':', ''), claim.invoice);
  add(out, 'summary', 'claimClass', t.claimClass.replace(/[:{].*$/, '').trim(), claim.claimClass);
  add(out, 'summary', 'totalCharges', t.totalCharges, claim.totalCharges);
  meta.claimEdit.systemGroups.forEach((g) => g.fields.forEach((f) => add(out, 'summary', f.key, f.label, claim.system[f.key])));
  claim.ub.lines.forEach((l, i) => add(out, 'paperImage', `line${i}`, `${l.revCode} ${l.desc}`, [l.hcpcs, l.units, l.charges].filter(Boolean).join(' · ')));
  claim.ub.dx.forEach((d, i) => add(out, 'paperImage', 'dx', meta.ub04.fl[67], d + (i ? '' : ' (principal)')));
  return out;
};

export const searchValues = (values, q) => {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return values.filter((v) => `${v.label} ${v.value}`.toLowerCase().includes(s)).slice(0, 12);
};
