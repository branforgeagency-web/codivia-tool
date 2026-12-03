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

module.exports = {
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
