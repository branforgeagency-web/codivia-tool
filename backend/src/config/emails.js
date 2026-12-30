// Everything an email shows: brand, colours, wording, formats. {name} placeholders are filled by src/email.
// Set `enabled: false` on a kind to stop that email.

const { FREE_CHARTS } = require('./chartPicks');

const EMAIL_BRAND = {
  name: 'Codivia',
  signoff: 'Regards,',
  team: 'Codivia Team',
  footer: 'This is an automatic message from a no-reply address. Please do not reply to this email.',
};

const EMAIL_THEME = { primary: '#c2410c', text: '#222222', muted: '#666666', border: '#eeeeee', panel: '#fafafa', page: '#f6f6f6', card: '#ffffff', onPrimary: '#ffffff' };

// Formats used to build values (chart link path is the student app route).
const EMAIL_FORMATS = {
  department: '{dept} · Chart #{position}',
  chartPath: '/charts/{dept}/{chartId}',
  score: '{score}%',
  scoreChange: '{before}% → {after}%',
  appealCount: '{accepted} of {total} accepted',
  finding: '{code} – {type}',
  reply: '{code} – {decision}',
  note: '{line}: {text}',
  date: { locale: 'en-IN', options: { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' } },
};

// Row / block labels. The keys are the ones listed in each email's `rows` and `blocks` below.
const EMAIL_LABELS = {
  title: 'Chart name',
  chartId: 'Chart ID',
  department: 'Department',
  disease: 'System / disease',
  level: 'Level',
  submitted: 'Submitted on',
  actionAt: 'Reviewed on',
  round: 'Audit round',
  status: 'Status',
  verdict: 'Auditor decision',
  autoScore: 'Automatic score',
  score: 'Score',
  findingCount: 'Findings',
  appeal: 'Appeal result',
  auditor: 'Auditor',
  findings: 'Findings',
  remarks: 'Auditor remarks',
  replies: 'Auditor replies',
  button: 'Open chart in Codivia',
  studentFallback: 'Student',
  noCode: 'Whole chart',
};

const EMAIL_VERDICTS = { agree: 'Agreed with the automatic score', adjusted: 'Score adjusted by the auditor', set: 'Score set by the auditor' }; // set: there was no automatic score

// Each email: wording, then which detail rows and text blocks it shows (in order). Rows without a value are left out.
const CHART_ROWS = ['title', 'chartId', 'department', 'disease', 'level', 'submitted', 'actionAt'];
const AUDIT_EMAILS = {
  audited: {
    enabled: true,
    status: 'Audited',
    subject: 'Codivia – Your chart has been audited: {chart}',
    heading: 'Your chart has been audited',
    intro: 'Hello {student}, your auditor has reviewed your submitted chart. Here is the summary.',
    next: 'Log in to Codivia to see every finding in detail. You can correct your coding or appeal a finding you disagree with.',
    rows: [...CHART_ROWS, 'round', 'status', 'verdict', 'autoScore', 'score', 'findingCount', 'auditor'],
    blocks: ['findings', 'remarks'],
  },
  updated: {
    enabled: true,
    status: 'Audit updated',
    subject: 'Codivia – Your chart audit was updated: {chart}',
    heading: 'Your chart audit was updated',
    intro: 'Hello {student}, your auditor has updated the audit of your chart. Here is the new summary.',
    next: 'Log in to Codivia to see the updated findings in detail.',
    rows: [...CHART_ROWS, 'round', 'status', 'verdict', 'autoScore', 'score', 'findingCount', 'auditor'],
    blocks: ['findings', 'remarks'],
  },
  appealAnswered: {
    enabled: true,
    status: 'Appeal answered',
    subject: 'Codivia – Your appeal has been answered: {chart}',
    heading: 'Your appeal has been answered',
    intro: 'Hello {student}, your auditor has answered your appeal.',
    next: 'Log in to Codivia to read the full reply to each finding.',
    rows: [...CHART_ROWS, 'round', 'status', 'appeal', 'score', 'auditor'],
    blocks: ['replies'],
  },
  completed: {
    enabled: true,
    status: 'Completed',
    subject: 'Codivia – Your chart audit is completed: {chart}',
    heading: 'Your chart audit is completed',
    intro: 'Hello {student}, your auditor has verified and completed the audit of your chart.',
    next: 'This chart is now closed. You can Redo it from your chart list if you want another attempt.',
    rows: [...CHART_ROWS, 'round', 'status', 'score', 'auditor'],
    blocks: [],
  },
  // Full audit report the auditor sends by hand from the queue (verified & completed charts only).
  report: {
    enabled: true,
    status: 'Verified & completed',
    subject: 'Codivia – Audit report: {chart}',
    heading: 'Your audit report',
    intro: 'Hello {student}, here is the full audit report of your chart from your auditor.',
    next: 'This chart is closed. You can Redo it from your chart list if you want another attempt.',
    rows: [...CHART_ROWS, 'round', 'status', 'verdict', 'autoScore', 'score', 'findingCount', 'appeal', 'auditor'],
    blocks: ['findings', 'remarks', 'replies'],
  },
};

// Account and purchase emails (email/account.js). The welcome email shows the password the student typed (user's choice, 2026-12-28).
const ACCOUNT_EMAILS = {
  // Only accounts / payments this recent are emailed, so switching emails on never writes to old ones.
  recentDays: 2,
  welcome: {
    enabled: true,
    subject: 'Welcome to Codivia: your sign-in details',
    heading: 'Your Codivia account is ready',
    intro: 'Hello {student}, thank you for signing up. Use these details to sign in to the Codivia website and the Codivia practice software.',
    next: `${FREE_CHARTS.count ? `Your account starts with ${FREE_CHARTS.count} free charts: open Choose Charts to pick them. ` : ''}Keep this email private and do not share your password. If you forget it, contact your administrator.`,
    rows: ['signInEmail', 'password', 'studentId'],
    labels: { signInEmail: 'Sign-in email', password: 'Password', studentId: 'Student ID', button: 'Sign in to Codivia' },
    passwordText: 'The one you chose when you signed up', // only when the password did not reach us
    path: '/sign-in',
  },
  purchase: {
    enabled: true,
    subject: 'Codivia – Payment received: {item}',
    heading: 'Your charts are ready',
    intro: 'Hello {student}, we received your payment. Thank you.',
    nextPicks: 'Sign in and open Choose Charts to pick your charts, from any department, system, disease and difficulty. Choose them all before your access ends: charts not chosen by then are lost.',
    nextReady: 'Sign in and open My Charts to start. Your charts are already there.',
    rows: ['item', 'charts', 'price', 'discount', 'amount', 'paidAt', 'expiresAt', 'orderId', 'paymentId'],
    labels: { item: 'Item', charts: 'Charts', price: 'Price', discount: 'Coupon', amount: 'Amount paid', paidAt: 'Paid on', expiresAt: 'Access until', orderId: 'Order ID', paymentId: 'Payment ID', button: 'Open Codivia' },
    discountText: '{code} (−{discount})',
    pathPicks: '/choose-charts',
    pathReady: '/charts',
  },
  // Every time the student adds charts from a bought pack (Choose Charts).
  chartsAdded: {
    enabled: true,
    subject: 'Codivia – Charts added: {count}',
    heading: 'Your charts were added',
    intro: 'Hello {student}, these charts are now in My Charts.',
    next: 'Sign in and open My Charts to start. Charts you added cannot be removed or changed for others.',
    rows: ['count', 'left', 'expiresAt'],
    labels: { count: 'Charts added', left: 'Left to choose', expiresAt: 'Access until', list: 'Your charts', button: 'Open My Charts' },
    path: '/charts',
  },
  // Before a bought pack ends: once per step in `days` (services/packReminder.service.js).
  packEnding: {
    enabled: true,
    days: [7, 1], // days before the end
    everyMinutes: 60, // how often the server checks
    listMax: 50, // charts named in the email
    subject: 'Codivia – Your package ends on {expiresAt}',
    heading: 'Your package ends soon',
    intro: 'Hello {student}, your access to {item} ends on {expiresAt}.',
    nextLock: 'The charts below will then be locked in My Charts. Your saved work and scores are kept. To open them again, buy a package and unlock them with your new balance.',
    nextUnchosen: 'You have not chosen all your charts yet. Choose them before the package ends, or they are lost.',
    rows: ['item', 'expiresAt', 'locking', 'unchosen'],
    labels: { item: 'Package', expiresAt: 'Access until', locking: 'Charts that will lock', unchosen: 'Not chosen yet', list: 'Charts that will lock', button: 'Open My Charts', choose: 'Choose charts' },
    more: '… and {n} more',
    path: '/charts',
    pathChoose: '/choose-charts',
  },
  // One per order, however many times the student tried.
  paymentFailed: {
    enabled: true,
    subject: 'Codivia – Payment failed: {item}',
    heading: 'Your payment did not go through',
    intro: 'Hello {student}, your payment could not be completed, so no charts were added to your account.',
    next: 'You can try again with another card, UPI or bank. If money was debited, your bank normally returns it within 5–7 working days. If you have already paid on a later try, please ignore this email.',
    rows: ['item', 'charts', 'amount', 'reason', 'method', 'failedAt', 'orderId', 'paymentId'],
    labels: { item: 'Item', charts: 'Charts', amount: 'Amount', reason: 'Reason', method: 'Payment method', failedAt: 'Tried on', orderId: 'Order ID', paymentId: 'Payment ID', button: 'Try again' },
    methods: { card: 'Card', upi: 'UPI', netbanking: 'Net banking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later' },
    // Only an order in one of these states is emailed: a later try may have worked.
    statuses: ['created', 'expired'],
    path: '/buy-charts',
  },
};

const EMAIL_LIMITS = { remarks: 1500, reply: 400, replies: 10, findings: 15, comment: 300 };

// chartButton: show the "Open chart in Codivia" button (and link in the text part).
const EMAIL_OPTIONS = { chartButton: false };

module.exports = { EMAIL_BRAND, EMAIL_THEME, EMAIL_FORMATS, EMAIL_LABELS, EMAIL_VERDICTS, AUDIT_EMAILS, ACCOUNT_EMAILS, EMAIL_LIMITS, EMAIL_OPTIONS };
