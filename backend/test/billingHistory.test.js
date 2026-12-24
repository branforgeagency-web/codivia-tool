const test = require('node:test');
const assert = require('node:assert');
const B = require('../src/config/billing');
const { historyOf } = require('../src/utils/billingHistory');

test('history: newest first, name / icon from the type, own name kept, unknown type falls back', () => {
  const h = historyOf({
    history: [
      { at: '2026-09-10', type: 'claimSent' },
      { at: '2026-10-11', type: 'variance', event: 'Underpayment - Created', statusAfter: 'outstanding' },
      { at: '2026-09-12', event: 'Something old' },
    ],
  });
  assert.deepStrictEqual(h.map((e) => e.event), ['Underpayment - Created', 'Something old', B.HISTORY_TYPES.claimSent.label]);
  assert.strictEqual(h[0].statusAfter, 'Outstanding');
  assert.strictEqual(h[1].type, B.HISTORY_DEFAULT_TYPE);
  assert.strictEqual(h[2].icon, B.HISTORY_TYPES.claimSent.icon);
});

test('every event type belongs to a filter category; "Other" starts partly on', () => {
  const cats = B.HISTORY_CATEGORIES.map((c) => c.key);
  Object.values(B.HISTORY_TYPES).forEach((t) => assert.ok(cats.includes(t.category)));
  const other = Object.values(B.HISTORY_TYPES).filter((t) => t.category === 'other');
  assert.ok(other.some((t) => t.off) && other.some((t) => !t.off));
});
