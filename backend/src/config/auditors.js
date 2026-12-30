// Coding audit: auditors review students' submitted charts (admin assigns students to an auditor
// per department) and either agree with the automatic score or adjust it.

// Where an audit stands. A chart with no ChartAudit row (or one made for an older submission) is pending.
const AUDIT_STATUS = Object.freeze({ PENDING: 'pending', DRAFT: 'draft', COMPLETED: 'completed' });

// Auditor's decision on the automatic score.
const AUDIT_VERDICTS = Object.freeze({ AGREE: 'agree', ADJUSTED: 'adjusted' });
const AUDIT_VERDICT_LIST = Object.freeze(Object.values(AUDIT_VERDICTS));

// What the auditor found on one code (industry audit categories).
const FINDING_TYPES = Object.freeze([
  { key: 'upcoding', label: 'Upcoding — level/code higher than documented' },
  { key: 'undercoding', label: 'Undercoding — level/code lower than documented' },
  { key: 'missing', label: 'Missing code' },
  { key: 'unsupported', label: 'Code not supported by documentation' },
  { key: 'sequencing', label: 'Incorrect sequencing' },
  { key: 'modifier', label: 'Modifier missing or incorrect' },
  { key: 'linkage', label: 'Diagnosis pointer / linkage' },
  { key: 'poa', label: 'POA indicator' },
  { key: 'drg', label: 'MS-DRG' },
  { key: 'unbundling', label: 'Unbundling / NCCI' },
  { key: 'other', label: 'Other' },
]);
const FINDING_TYPE_KEYS = Object.freeze(FINDING_TYPES.map((f) => f.key));

// Submissions scoring below this are flagged "Priority" and listed first.
const AUDIT_PRIORITY_BELOW = 80;

// Audit queue tabs, in display order.
const AUDIT_QUEUE_TABS = Object.freeze([
  { key: 'pending', label: 'To audit' },
  { key: 'draft', label: 'In progress' },
  { key: 'completed', label: 'Audited' },
  { key: 'appeals', label: 'Appeals' }, // completed audits with a student appeal waiting for an answer
  { key: 'finalized', label: 'Completed' }, // verified & completed by the auditor
  { key: 'redone', label: 'Redo' }, // charts the student redid: earlier audited attempts (read only) and the new attempt
  { key: 'all', label: 'All' },
]);
const AUDIT_QUEUE_TAB_KEYS = Object.freeze(AUDIT_QUEUE_TABS.map((t) => t.key));

// Admin Users page → Auditors tab filters.
const AUDITOR_STATUS_FILTERS = Object.freeze([
  { key: 'all', label: 'All auditors' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'disabled', label: 'Disabled' },
]);
const AUDITOR_STATUS_KEYS = Object.freeze(AUDITOR_STATUS_FILTERS.map((f) => f.key));

// Status badges (label + colour tone) shown on the auditor pages.
const AUDIT_STATUS_LIST = Object.freeze([
  { key: AUDIT_STATUS.PENDING, label: 'To audit', tone: 'warn' },
  { key: AUDIT_STATUS.DRAFT, label: 'In progress', tone: 'info' },
  { key: AUDIT_STATUS.COMPLETED, label: 'Audited', tone: 'ok' },
]);

const AUDIT_VERDICT_OPTIONS = Object.freeze([
  { key: AUDIT_VERDICTS.AGREE, label: 'Agree', hint: 'keep the automatic score' },
  { key: AUDIT_VERDICTS.ADJUSTED, label: 'Adjust', hint: 'set the audited score' },
]);

// How answer-key rows (Chart.answerKey[].type) are grouped on the review screen.
const ANSWER_KEY_GROUPS = Object.freeze([
  { key: 'dx', label: 'Diagnoses (ICD-10-CM) — in submitted sequence', types: ['PDx', 'SDx', 'Dx'], field: 'dx' },
  { key: 'lines', label: 'Charge lines (CPT / HCPCS)', types: ['CPT', 'HCPCS'], field: 'lines' },
  { key: 'pcs', label: 'Procedures (ICD-10-PCS)', types: ['PCS'], field: 'pcs' },
  { key: 'mods', label: 'Modifiers in the answer key', types: ['MOD'], field: null },
  { key: 'drg', label: 'MS-DRG', types: ['DRG'], field: 'drg' },
]);

// The auditor's worksheet: everything the student worked on, one section per workspace step, in
// workspace order (OP / professional: E/M → CPT → HCPCS → ICD-10-CM → Modifiers & Dx link; IP facility:
// ICD-10-CM → ICD-10-PCS → Abstract → MS-DRG). `when`: lines = charts with charge lines, facility =
// inpatient facility, denial = denial work; no `when` = every chart. `step` = the coding step whose
// "None at this visit" tick (draft.noneSteps) the section shows. `finding` = the finding type a
// flagged row starts with (missed rows: missing, rows not in the key: unsupported). Built by utils/auditItems.js.
const AUDIT_SECTIONS = Object.freeze([
  { key: 'decision', label: 'Denial decision', when: 'denial', finding: 'other' },
  { key: 'em', label: 'E/M level', when: 'lines', step: 'em', finding: 'upcoding' },
  { key: 'cpt', label: 'CPT procedures & services', when: 'lines', step: 'cpt' },
  { key: 'hcpcs', label: 'HCPCS Level II', when: 'lines', step: 'hcpcs' },
  { key: 'dx', label: 'ICD-10-CM diagnoses (in sequence)', step: 'dx', finding: 'sequencing' },
  { key: 'pcs', label: 'ICD-10-PCS procedures', when: 'facility', step: 'pcs' },
  { key: 'mods', label: 'Modifiers, units & diagnosis link', when: 'lines', step: 'mods', finding: 'modifier' },
  { key: 'abs', label: 'Abstract', when: 'facility' },
  { key: 'drg', label: 'MS-DRG', when: 'facility', finding: 'drg' },
  { key: 'claim', label: 'E/M details, claim edits & notes' },
]);

// Which charge line goes in which section (same rules as the workspace's lineStep in model.js).
const AUDIT_CODE_PATTERNS = Object.freeze({ em: '^99(2[0-1][1-5]|20[2-5]|28[1-5])$', hcpcs: '^[A-Z]\\d{4}$' });

// Badge on each worksheet row.
const AUDIT_ITEM_STATES = Object.freeze({
  ok: { label: 'Matches key', tone: 'ok' },
  diff: { label: 'Check details', tone: 'warn' },
  extra: { label: 'Not in key', tone: 'bad' },
  missed: { label: 'Missed', tone: 'warn' },
  none: { label: 'Marked none', tone: 'info' },
  info: { label: 'Student entry', tone: 'info' },
});

// Labels for the non-code entries on the worksheet.
const AUDIT_FIELD_LABELS = Object.freeze({
  admitType: 'Admission type',
  admitSrc: 'Admission source',
  admitDx: 'Admitting diagnosis',
  disp: 'Discharge disposition',
  attending: 'Attending physician',
  ptGrid: 'E/M patient type',
  emTime: 'E/M total time (minutes)',
  notes: 'Student’s claim notes',
  ack: 'Claim edit accepted',
  decision: 'Decision',
  comment: 'Comment',
  notified: 'Charge review team notified',
  drg: 'MS-DRG',
  none: 'None at this visit',
});
const AUDIT_VALUE_LABELS = Object.freeze({
  ptGrid: { new: 'New patient', est: 'Established patient', ed: 'Emergency department' },
  decision: { correct: 'Correct the charge and resubmit', appeal: 'Appeal', writeoff: 'Write off' },
  notified: { true: 'Yes', false: 'No' },
});

// Every worksheet row must be marked Agree or carry a finding before the audit can be completed.
const AUDIT_RULES = Object.freeze({
  reviewAll: true,
  reviewAllMessage: 'Review every item first: mark it Agree or add a finding ({n} left).',
});

const AUDIT_LIMITS_CFG = Object.freeze({
  search: 100,
  defaultLimit: 10,
  dashboardLimit: 5, // rows per page in the dashboard lists (Next to audit, Recently audited)
  maxLimit: 100,
  findings: 50,
  findingComment: 1000,
  feedback: 4000,
  code: 30,
  item: 320,
  items: 1000,
  assignStudents: 2000,
});

// ---- Student side: Submit to Audit, and appeals of audit findings ----

// After submitting, the student sees the score only: the checks, missed / wrong codes and the key's
// MS-DRG are left out of every student read. The student learns the issues from the audit findings.
const STUDENT_HIDDEN_RESULT_FIELDS = Object.freeze(['submission', 'checks', 'miss', 'missed', 'wrong', 'ip', 'drgOk', 'drgKey']);

// Score screen actions and wording (sent with the chart as `auditFlow`).
const RESULT_ACTIONS = Object.freeze({
  note: 'Your coding has been scored. Send it to your auditor: the issues they find appear on this chart once the audit is done.',
  // Chart without an answer key: no score until the AI analysis (or the auditor) gives one.
  unscoredNote: 'This chart has no score yet. Run “Validate using AI” to get your score, or send it to your auditor to be scored.',
  aiScoredNote: 'This score comes from the AI analysis and can be wrong. Send the chart to your auditor for the final score.',
  ai: { label: 'Validate using AI', hint: 'Coming soon', enabled: false },
  audit: {
    label: 'Submit to Audit',
    sent: 'Sent to auditor',
    sentHint: 'Your auditor will review this chart. Open it again later to see the findings.',
    noAuditor: 'No auditor is assigned to you for this department yet. Ask your admin.',
    already: 'This submission has already been sent to your auditor.',
  },
});

// A student may appeal (rebut) the findings of a completed audit once, within windowDays of it.
// The auditor accepts (finding withdrawn) or upholds each appealed finding and may change the score.
const APPEAL_STATUS = Object.freeze({ OPEN: 'open', ANSWERED: 'answered' });
const APPEAL_STATUS_LIST = Object.freeze([
  { key: APPEAL_STATUS.OPEN, label: 'Appeal pending', tone: 'warn' },
  { key: APPEAL_STATUS.ANSWERED, label: 'Appeal answered', tone: 'ok' },
]);

// Where a submitted chart stands in the audit, shown to the student in their chart list and on the
// chart (badge tones: .dc-badge ok / warn / info / muted). Worked out by studentAuditState in
// studentAudit.service.js.
const STUDENT_AUDIT_STATES = Object.freeze({
  notSent: { label: 'Not sent to audit', tone: 'warn', hint: 'Open the chart and press Submit to Audit' },
  sent: { label: 'Waiting for audit', tone: 'muted', hint: 'Sent to your auditor' },
  inReview: { label: 'Audit in progress', tone: 'info', hint: 'Your auditor is reviewing it' },
  audited: { label: 'Audited', tone: 'ok', hint: 'Open the chart to see the findings, appeal, or Redo it to work on it again' },
  appealOpen: { label: 'Appeal pending', tone: 'warn', hint: 'Waiting for your auditor’s answer' },
  appealAnswered: { label: 'Appeal answered', tone: 'ok', hint: 'Open the chart to see the answer' },
  paused: { label: 'Correcting', tone: 'warn', hint: 'You are correcting your coding: press Continue audit when done' },
  completed: { label: 'Completed', tone: 'ok', hint: 'Verified by your auditor' },
});

// What the student may do on a submitted chart, by audit state (studentAuditActions). A chart is
// locked (no Submit) while it is with the auditor; "Correct my coding" (pause) reopens it and the
// Submit button becomes "Continue audit"; Redo starts a new attempt and keeps the old one in history.
// Redo / pause are refused while the auditor is reviewing it or an appeal waits for an answer.
const STUDENT_AUDIT_ACTIONS = Object.freeze({
  // Buttons on the workspace status bar (2026-12-10, user's choice: off). Sending to audit is on the score
  // screen after Submit; an audited chart is fixed with Redo (new attempt; the old audit stays with the auditor).
  bar: { sendToAudit: false, correct: false },
  open: { label: 'Continue on chart', hint: 'Open the chart: see the audit, appeal or Redo it' },
  view: { label: 'View chart', hint: 'Open the completed chart' },
  pause: {
    label: 'Correct my coding',
    hint: 'Take the chart back from the audit to fix it. Your auditor sees it as “Student correcting”.',
    confirm: 'Take this chart back from the audit to correct it? When you are done, press Continue audit to send it back.',
    done: 'You can now correct your coding. Press Continue audit when you are done.',
  },
  continueAudit: {
    label: 'Continue audit',
    confirm: 'Your corrected coding is scored again and goes back to your auditor. The earlier audit round stays in the history.',
  },
  redo: {
    label: 'Redo',
    title: 'Redo this chart?',
    confirm: 'You start this chart again from a blank coding sheet. Your current score, the audit, the appeal conversation and your coding are kept in the chart history, and the score is removed from your averages until you submit again.',
    busy: 'Starting again…',
    done: 'New attempt started. Your earlier attempt is in the history.',
  },
  panel: { label: 'Audit review', title: 'Audit review', close: 'Close audit review', hint: 'Findings, appeals and history' },
  history: { label: 'History', attempt: 'Attempt', round: 'Audit round', empty: 'No earlier attempts or rounds.' },
  locked: {
    sent: 'This chart is with your auditor. After the audit you can Redo it to work on it again.',
    inReview: 'Your auditor is reviewing this chart. Wait for the audit to finish.',
    audited: 'This chart has been audited. Use Redo to work on it again.',
    appealOpen: 'Your appeal is waiting for your auditor. Wait for the answer.',
    completed: 'Your auditor completed this chart. Use Redo to start a new attempt.',
  },
  busy: {
    inReview: 'Not possible while your auditor is reviewing this chart.',
    appealOpen: 'Not possible while your appeal waits for an answer.',
    completed: 'This chart is completed. Use Redo to start a new attempt.',
    notAudited: 'Nothing to correct yet: the chart is not with the auditor.',
  },
});

// Auditor: close the chart once the audit and every appeal are done. The student then sees
// "Completed" and can only Redo.
// Earlier attempts the student redid (ChartAttempt), shown in the queue's Redone tab and opened read only.
const AUDIT_REDONE = Object.freeze({
  tag: 'Redo',
  attempt: 'Attempt {n}',
  readOnly: 'The student pressed Redo after this audit and started the chart again. This earlier attempt is kept for the record and is read only.',
  view: 'View',
});

// "Report" in the auditor's queue (verified & completed rows): preview the audit report email, send it.
const AUDIT_REPORT = Object.freeze({
  label: 'Report',
  title: 'Audit report',
  to: 'To',
  subject: 'Subject',
  send: 'Send to student',
  resend: 'Send again',
  sending: 'Sending…',
  print: 'Print',
  sent: 'Report sent to {email}.',
  lastSent: 'Sent {date}',
  sentCount: 'Sent {n} times',
  never: 'Not sent yet',
  notFinal: 'Only verified & completed charts have a report. Verify & complete the audit first.',
  emailOff: 'Emails are switched off on this server, so the report cannot be sent. You can still print it.',
  noEmail: 'This student has no email address.',
  failed: 'The email could not be sent. Please try again in a moment.',
  cooldownSeconds: 60,
  cooldown: 'The report was just sent. You can send it again in a minute.',
  // The report as a document (in-app view / print). The email keeps its own layout (config/emails.js `report`).
  views: { doc: 'Document', email: 'Email' },
  doc: {
    brand: 'CODIVIA',
    title: 'Coding Audit Report',
    reference: 'Report No.',
    issued: 'Issued',
    sections: { details: 'Chart & audit details', scores: 'Result', findings: 'Audit findings', remarks: 'Auditor remarks', appeals: 'Appeal review' },
    fields: {
      chart: 'Chart',
      chartId: 'Chart ID',
      department: 'Department',
      disease: 'System / disease',
      level: 'Level',
      student: 'Student',
      studentId: 'Student ID',
      auditor: 'Auditor',
      round: 'Audit round',
      attempt: 'Attempt',
      submitted: 'Submitted',
      audited: 'Audited',
      verified: 'Verified & completed',
    },
    scores: { auto: 'Automatic score', final: 'Final audited score', verdict: 'Auditor decision', findings: 'Findings' },
    verdicts: { agree: 'Agreed with the automatic score', adjusted: 'Score adjusted by the auditor', set: 'Score set by the auditor' }, // set: there was no automatic score
    findingCols: { n: '#', code: 'Code', type: 'Finding', comment: 'Auditor comment' },
    appealCols: { code: 'Code', reason: 'Student’s reason', decision: 'Decision', reply: 'Auditor reply' },
    wholeChart: 'Whole chart',
    noFindings: 'No findings — the coding matched the documentation.',
    noRemarks: 'No remarks.',
    signed: 'Audited by {auditor} · Verified on {date}',
    footer: 'This report was generated by Codivia for training purposes. It reflects the auditor’s review of this submission.',
  },
  // Student side: chart list button, shown once the auditor has sent the report.
  student: {
    label: 'Report',
    title: 'Your audit report',
    hint: 'Open the audit report your auditor sent you',
    print: 'Print',
    received: 'Sent by your auditor on {date}',
    notSent: 'Your auditor has not sent the audit report for this chart yet.',
  },
});

const AUDIT_FINALIZE = Object.freeze({
  label: 'Verify & complete',
  confirm: 'Mark this chart as verified and completed? The student can no longer appeal or correct this attempt.',
  done: 'Chart verified and completed.',
  notReady: 'Complete the audit first.',
  appealOpen: 'Answer the student’s appeal first.',
  paused: 'The student is correcting this chart. Wait for them to continue the audit.',
  pausedNote: 'The student is correcting this chart. Wait for Continue audit, or verify & complete it now (their unsent corrections are then not audited).',
  already: 'This chart is already completed.',
  completedBadge: 'Verified',
  pausedBadge: 'Student correcting',
});
const APPEAL_DECISIONS = Object.freeze([
  { key: 'accepted', label: 'Accept — finding withdrawn', short: 'Accepted', tone: 'ok' },
  { key: 'upheld', label: 'Uphold — finding stands', short: 'Upheld', tone: 'danger', replyRequired: true },
]);
const APPEAL_DECISION_KEYS = Object.freeze(APPEAL_DECISIONS.map((d) => d.key));
// windowDays null = no time limit: the conversation stays open until the auditor completes the chart.
const APPEAL_RULES = Object.freeze({ windowDays: null, minReason: 1, maxReason: 1000, maxReply: 1000 });
const APPEAL_TEXT = Object.freeze({
  button: 'Appeal',
  cancel: 'Cancel',
  title: 'Appeal audit findings',
  hint: 'Tick the findings you disagree with and explain why your code is correct: quote the documentation or the coding guideline. Your auditor accepts or upholds each one.',
  reason: 'Why is your code correct?',
  send: 'Send appeal',
  sent: 'Appeal sent to your auditor',
  pending: 'Appeal sent — waiting for your auditor',
  answered: 'Your auditor answered your appeal',
  closed: 'The appeal window has closed ({days} days after the audit).',
  used: 'Your appeal is still waiting for your auditor’s answer.',
  again: 'Reply again',
  earlier: 'Earlier appeals',
  finalized: 'This chart is completed: appeals are closed.',
  none: 'Tick at least one finding to appeal.',
  short: 'Write at least {n} characters for each appealed finding.',
  yourReason: 'Your appeal',
  reply: 'Auditor reply',
  scoreChanged: 'Score after appeal',
  // auditor side
  auditorTitle: 'Student appeal',
  auditorHint: 'Accept or uphold each appealed finding. Accepting withdraws the finding; change the score if it should move.',
  answer: 'Send answer',
  answerFirst: 'Answer the student’s appeal before updating this audit.',
  replyRequired: 'Write a reply for each upheld finding.',
});

module.exports = {
  AUDIT_REDONE,
  STUDENT_HIDDEN_RESULT_FIELDS,
  RESULT_ACTIONS,
  APPEAL_STATUS,
  APPEAL_STATUS_LIST,
  STUDENT_AUDIT_STATES,
  STUDENT_AUDIT_ACTIONS,
  AUDIT_FINALIZE,
  AUDIT_REPORT,
  APPEAL_DECISIONS,
  APPEAL_DECISION_KEYS,
  APPEAL_RULES,
  APPEAL_TEXT,
  AUDIT_STATUS,
  AUDIT_VERDICTS,
  AUDIT_VERDICT_LIST,
  FINDING_TYPES,
  FINDING_TYPE_KEYS,
  AUDIT_PRIORITY_BELOW,
  AUDIT_QUEUE_TABS,
  AUDIT_QUEUE_TAB_KEYS,
  AUDITOR_STATUS_FILTERS,
  AUDITOR_STATUS_KEYS,
  AUDIT_LIMITS: AUDIT_LIMITS_CFG,
  AUDIT_STATUS_LIST,
  AUDIT_VERDICT_OPTIONS,
  ANSWER_KEY_GROUPS,
  AUDIT_SECTIONS,
  AUDIT_CODE_PATTERNS,
  AUDIT_ITEM_STATES,
  AUDIT_FIELD_LABELS,
  AUDIT_VALUE_LABELS,
  AUDIT_RULES,
};
