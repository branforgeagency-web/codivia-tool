// Email module (Amazon SES). Wording / colours / formats: config/emails.js. Settings: SES_* in .env.
//   sender.js  sendEmail({ to, subject, html, text }), emailEnabled()
//   render.js  renderEmail({ heading, intro, rows, blocks, next, link }) → { html, text }; fill, cut, esc
//   notify.js  sendToUser(userId, build), appLink(path)
//   audit.js   auditEmail(kind, …), buildAuditEmail(kind, data) — auditor actions → student
//   account.js welcomeEmail(userId, password), purchaseEmails(userId), paymentFailedEmail(userId, orderId) — each sent once; chartsAddedEmail(userId, { charts, left }); packEndingEmail(userId, { pack, charts, unchosen, mrns })
// New kind of email: add its wording to config/emails.js and a builder file like audit.js that uses renderEmail + sendToUser.
module.exports = {
  ...require('./sender'),
  ...require('./render'),
  ...require('./notify'),
  ...require('./audit'),
  ...require('./account'),
};
