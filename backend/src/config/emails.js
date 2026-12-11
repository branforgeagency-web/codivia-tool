// Everything an email shows: brand, colours, wording, formats. {name} placeholders are filled by src/email.
// Set `enabled: false` on a kind to stop that email.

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

const EMAIL_VERDICTS = { agree: 'Agreed with the automatic score', adjusted: 'Score adjusted by the auditor' };

// Each email: wording, then which detail rows and text blocks it shows (in order). Rows without a value are left out.
const CHART_ROWS = ['title', 'chartId', 'department', 'level', 'submitted', 'actionAt'];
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

const EMAIL_LIMITS = { remarks: 1500, reply: 400, replies: 10, findings: 15, comment: 300 };

// chartButton: show the "Open chart in Codivia" button (and link in the text part).
const EMAIL_OPTIONS = { chartButton: false };

module.exports = { EMAIL_BRAND, EMAIL_THEME, EMAIL_FORMATS, EMAIL_LABELS, EMAIL_VERDICTS, AUDIT_EMAILS, EMAIL_LIMITS, EMAIL_OPTIONS };
