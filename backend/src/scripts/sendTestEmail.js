// Sends a sample "chart audited" email to check the SES settings in .env.
// Usage: npm run email:test -- you@example.com
// In the SES sandbox the address must be verified in SES first (Identities → Create identity → Email address).
const { sendEmail, emailEnabled, buildAuditEmail } = require('../email');

const to = process.argv[2];
if (!to) {
  console.error('Usage: npm run email:test -- you@example.com');
  process.exit(1);
}
if (!emailEnabled()) {
  console.error('Emails are off: set SES_FROM_EMAIL in backend/.env');
  process.exit(1);
}
const mail = buildAuditEmail('audited', {
  student: { name: 'Test Student' },
  chart: { _id: 'TEST-0001', dept: 'TEST', deptName: 'Test Department', position: 1, title: 'Sample chart', difficulty: 'beginner' },
  result: { at: Date.now(), round: 1 },
  verdict: 'agree',
  autoScore: 85,
  auditorName: 'Test Auditor',
  score: 85,
  findings: [{ code: 'I10', type: 'missing', comment: 'Sample finding' }],
  remarks: 'This is a test email from Codivia.',
});
sendEmail({ to, ...mail }).then((r) => {
  console.log(r.sent ? `Sent (message id ${r.id})` : `Not sent: ${r.failed || r.skipped}`);
  process.exit(r.sent ? 0 : 1);
});
