import { LinkText, date, fill } from '../../../../../components/index.js';

// Value of one coverage field by its config type (verify = link + last verified, effective = date range).
export function coverageValue(field, c, t) {
  if (field.type === 'verify') {
    return {
      value: c.verifyStatus && <LinkText external>{c.verifyStatus}</LinkText>,
      note: c.verifiedAt && fill(t.lastVerified, { date: date(c.verifiedAt) }),
    };
  }
  if (field.type === 'effective') {
    const from = c.effectiveFrom && fill(t.effectiveFrom, { date: date(c.effectiveFrom) });
    const to = c.effectiveTo && fill(t.effectiveTo, { date: date(c.effectiveTo) });
    return { value: [from, to].filter(Boolean).join(' ') };
  }
  return { value: c[field.key] };
}
