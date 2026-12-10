const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildAuditEmail, auditEmail } = require('../src/email');

const base = {
  student: { name: 'Ravi' },
  chart: { _id: 'EM-0001', dept: 'EM', deptName: 'Emergency', position: 3, title: 'Chest pain ED visit', difficulty: 'beginner' },
  result: { at: Date.UTC(2026, 11, 10, 6, 30), round: 2 },
  auditorName: 'Asha Auditor',
};

test('audited email: chart details, decision, scores, findings and remarks', () => {
  const m = buildAuditEmail('audited', {
    ...base,
    verdict: 'adjusted',
    autoScore: 90,
    score: 82,
    findings: [{ code: 'I10', type: 'unsupported', comment: 'Not in the A/P' }, { code: '', type: 'other' }],
    remarks: 'Check the primary diagnosis.',
  });
  assert.ok(m.subject.includes('Chest pain ED visit'));
  for (const s of [
    'Hello Ravi',
    'Chart name: Chest pain ED visit',
    'Chart ID: EM-0001',
    'Emergency · Chart #3',
    'Level: Beginner',
    'Submitted on: 10 Dec 2026',
    'Audit round: 2',
    'Score adjusted by the auditor',
    'Automatic score: 90%',
    'Score: 82%',
    'Findings: 2',
    'I10 – Code not supported by documentation: Not in the A/P',
    'Whole chart – Other',
    'Check the primary diagnosis.',
  ])
    assert.ok(m.text.includes(s), s);
});

test('appeal email shows the score change and each decision', () => {
  const m = buildAuditEmail('appealAnswered', {
    ...base,
    score: 90,
    scoreBefore: 80,
    appeal: { accepted: 1, total: 2, items: [{ code: 'I10', decision: 'accepted' }, { code: 'E119', decision: 'upheld', reply: 'Not addressed at this visit' }] },
  });
  for (const s of ['80% → 90%', '1 of 2 accepted', 'I10 – Accepted', 'E119 – Upheld: Not addressed at this visit']) assert.ok(m.text.includes(s), s);
});

test('completed email has no findings; empty rows are left out; auditor text is HTML-escaped', () => {
  const m = buildAuditEmail('completed', { ...base, result: {}, score: 75, findings: [{ code: 'x', type: 'other' }] });
  assert.ok(!m.text.includes('Findings') && !m.text.includes('Submitted on') && !m.text.includes('Audit round'));
  const a = buildAuditEmail('audited', { ...base, score: 75, remarks: '<script>x</script>' });
  assert.ok(!a.html.includes('<script>') && a.html.includes('&lt;script&gt;'));
});

test('unknown or disabled kind builds and sends nothing', async () => {
  assert.equal(buildAuditEmail('nope', base), null);
  assert.deepEqual(await auditEmail('nope', { studentId: 'x', chartId: 'y' }), { skipped: 'off' });
});
