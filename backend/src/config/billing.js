// Medical billing (biller role): hospital accounts worked in the billing workarea, separate from
// the coding workspace. Every label, tab, column and colour the billing screens show comes from
// here (sent by GET /billing/meta), so the UI has no fixed wording.

// Department key of the billing packages (data/chartLibrary.data.js): a biller sees only purchases made for it.
const BILLING_DEPT = 'BILL';

const BILLING_LIMITS = Object.freeze({ search: 80, defaultLimit: 20, maxLimit: 100 });

// Workarea tabs, in order. ready: false = shows the "not built yet" note until that tab exists.
const BILLING_TABS = Object.freeze([
  { key: 'acctSummary', label: 'Acct Summary', ready: false },
  { key: 'guarSummary', label: 'Guar Summary', ready: false },
  { key: 'txInquiry', label: 'Tx Inquiry', ready: true },
  { key: 'liabilityBuckets', label: 'Liability Buckets', ready: true },
  { key: 'coverages', label: 'Coverages', ready: false },
  { key: 'claimInfo', label: 'Claim Info', ready: false },
  { key: 'coding', label: 'Coding', ready: false },
  { key: 'abstracting', label: 'Abstracting', ready: false },
  { key: 'codeIntegration', label: 'Code Integration', ready: false },
  { key: 'history', label: 'History', title: 'Account History', ready: true },
  { key: 'systemActions', label: 'System Actions', ready: false },
  { key: 'correspondence', label: 'Correspondence List', ready: false },
]);
const BILLING_DEFAULT_TAB = 'liabilityBuckets';

// Toolbar under the tab title. enabled: false = shown but not working yet.
const BILLING_TOOLBAR = Object.freeze([
  { key: 'refresh', icon: 'bi-arrow-clockwise', label: '', title: 'Refresh', enabled: true },
  { key: 'prev', icon: 'bi-arrow-left', label: '', title: 'Previous account', enabled: true },
  { key: 'next', icon: 'bi-arrow-right', label: '', title: 'Next account', enabled: true },
  { key: 'list', icon: 'bi-list-ul', label: 'List', enabled: true },
  { key: 'accountActivities', icon: 'bi-journal-text', label: 'Account Activities', menu: true, enabled: false },
  { key: 'collectPayment', icon: 'bi-cash-coin', label: 'Collect Payment', enabled: false },
  { key: 'patientRefund', icon: 'bi-arrow-counterclockwise', label: 'Patient Refund', enabled: false },
  { key: 'goTo', icon: 'bi-box-arrow-up-right', label: 'Go To', menu: true, enabled: false },
  { key: 'finish', icon: 'bi-check-lg', label: 'Finish', enabled: false },
  { key: 'unitChargeEntry', icon: 'bi-diamond', label: 'Unit Charge Entry', enabled: false },
  { key: 'docPop', icon: 'bi-file-earmark-text', label: 'Doc Pop', enabled: false },
  { key: 'queryViewer', icon: 'bi-person-badge', label: 'Combined Query Viewer', enabled: false },
]);

// Liability bucket kinds: title, icon and colour line, in screen order.
const BUCKET_KINDS = Object.freeze([
  { key: 'prebilled', label: 'Prebilled', icon: 'bi-hourglass-split', tone: 'violet' },
  { key: 'insurance', label: 'Insurance', icon: 'bi-umbrella', tone: 'green' },
  { key: 'selfPay', label: 'Self-Pay', icon: 'bi-person-fill', tone: 'purple' },
]);
const BUCKET_KIND_KEYS = BUCKET_KINDS.map((k) => k.key);

// Columns of a bucket row. type money = right aligned amount; tone = coloured when the row is open.
const BUCKET_COLUMNS = Object.freeze([
  { key: 'status', label: 'Status', type: 'status' },
  { key: 'form', label: 'Form', type: 'text' },
  { key: 'lastClaim', label: 'Last Clm', type: 'date' },
  { key: 'invoice', label: 'Invoice #', type: 'link' },
  { key: 'payer', label: 'Payer', type: 'payer' },
  { key: 'charges', label: 'Chgs', type: 'money' },
  { key: 'priorCredits', label: 'Prv Cred', type: 'money' },
  { key: 'payments', label: 'Pmts', type: 'money' },
  { key: 'adjustments', label: 'Adjs', type: 'money' },
  { key: 'transferOut', label: 'Trans Out', type: 'money' },
  { key: 'balance', label: 'Balance', type: 'money' },
]);

// Bucket statuses. open: true = the row is shown in the "needs work" colour.
const BUCKET_STATUSES = Object.freeze([
  { key: 'created', label: 'Created', open: false },
  { key: 'ready', label: 'Ready to Bill', open: true },
  { key: 'billed', label: 'Billed', open: true },
  { key: 'outstanding', label: 'Outstanding', open: true },
  { key: 'denied', label: 'Denied', open: true },
  { key: 'closed', label: 'Closed', open: false },
  // hidden: listed only with "Show Rejected/Replaced". Rejected = the payer refused the claim (e.g. wrong
  // coverage, then billed to the right payer); Replaced = a corrected claim (TOB xx7) took its place.
  { key: 'rejected', label: 'Rejected', open: false, hidden: true },
  { key: 'replaced', label: 'Replaced', open: false, hidden: true },
]);
// Liability Buckets list options: showRejected = the box starts ticked.
const BUCKET_LIST_OPTIONS = Object.freeze({ showRejected: false });
const BUCKET_STATUS_KEYS = BUCKET_STATUSES.map((s) => s.key);

// Tabs inside one opened bucket. ready: false = "not built yet" note.
const BUCKET_TABS = Object.freeze([
  { key: 'overview', label: 'Overview', icon: 'bi-search', ready: true },
  { key: 'followUp', label: 'Follow-up', icon: 'bi-people', ready: true },
  { key: 'reimbursement', label: 'Reimbursement', icon: 'bi-receipt', ready: true },
  { key: 'transactions', label: 'Transactions', icon: 'bi-list-columns', ready: true },
  { key: 'history', label: 'History', icon: 'bi-clock-history', ready: true },
]);

// ---- Bucket History tab ----
// Filter check boxes; each covers the event types of its category (half ticked when only some are on).
const HISTORY_CATEGORIES = Object.freeze([
  { key: 'user', label: 'User Notes and Activities' },
  { key: 'notable', label: 'Notable Bucket Events' },
  { key: 'communication', label: 'Communication' },
  { key: 'other', label: 'Other' },
]);
// What a history event can be. off: true = not shown until ticked; recent: true = also listed in the
// Overview's Recent History.
const HISTORY_TYPES = Object.freeze({
  accountNote: { label: 'Account Note', category: 'user', icon: 'bi-sticky' },
  followUpNote: { label: 'Follow-up Note', category: 'user', icon: 'bi-chat-left-text' },
  activity: { label: 'Activity Performed', category: 'user', icon: 'bi-person-check' },
  bucketCreated: { label: 'Bucket Created', category: 'notable', icon: 'bi-plus-square' },
  claimAccepted: { label: 'Claim Accepted', category: 'notable', icon: 'bi-check-circle', recent: true },
  claimRejected: { label: 'Claim Rejected', category: 'notable', icon: 'bi-x-circle', recent: true },
  claimReplaced: { label: 'Claim Replaced', category: 'notable', icon: 'bi-files', recent: true },
  claimDenied: { label: 'Claim Denied', category: 'notable', icon: 'bi-slash-circle', recent: true },
  payment: { label: 'Payment', category: 'notable', icon: 'bi-cash', recent: true },
  refund: { label: 'Refund', category: 'notable', icon: 'bi-arrow-return-left', recent: true },
  adjustment: { label: 'Adjustment', category: 'notable', icon: 'bi-sliders' },
  reversal: { label: 'Reversal', category: 'notable', icon: 'bi-arrow-counterclockwise' },
  transferIn: { label: 'Transfer In', category: 'notable', icon: 'bi-box-arrow-in-right' },
  transferOut: { label: 'Transfer Out', category: 'notable', icon: 'bi-box-arrow-right' },
  variance: { label: 'Variance Created', category: 'notable', icon: 'bi-people-fill', recent: true },
  claimSent: { label: 'Claim Sent', category: 'communication', icon: 'bi-send' },
  messageReceived: { label: 'Message Received', category: 'communication', icon: 'bi-envelope', recent: true },
  letterSent: { label: 'Letter Sent', category: 'communication', icon: 'bi-envelope-paper' },
  workqueue: { label: 'Workqueue Change', category: 'other', icon: 'bi-inboxes' },
  otherEvent: { label: 'Other Event', category: 'other', icon: 'bi-dot' },
  claimEdit: { label: 'Claim Edit', category: 'other', icon: 'bi-pencil-square', off: true },
  systemUpdate: { label: 'System Update', category: 'other', icon: 'bi-gear', off: true },
});
const HISTORY_DEFAULT_TYPE = 'otherEvent';
// "Show last" choices; months: null = everything.
const HISTORY_PERIODS = Object.freeze([
  { key: '3m', label: '3 Months', months: 3, default: true },
  { key: '6m', label: '6 Months', months: 6 },
  { key: 'all', label: 'All', months: null },
]);
// Facts shown when an event is opened (the bucket right after the action).
const HISTORY_FACTS = Object.freeze([
  { key: 'amount', label: 'Amount', type: 'money', optional: true },
  { key: 'balanceAfter', label: 'Balance After', type: 'money', optional: true },
  { key: 'statusAfter', label: 'Bucket Status After', optional: true },
]);
const BUCKET_HISTORY = Object.freeze({
  filters: { label: 'Filters', icon: 'bi-funnel-fill', tone: 'teal' },
  events: { label: 'Bucket History', icon: 'bi-clock-history', tone: 'blue' },
});

// ---- Account History tab (whole hospital account: notes, activities, system actions) ----
// Levels shown in the Level column.
const ACCT_HISTORY_LEVELS = Object.freeze({ acct: 'Acct', guar: 'Guar', authCert: 'Auth/Cert', bucket: 'Bucket' });
// Activity types, in the order of the "Show Activity Types" grid (row by row) and of the sections.
// kind: note (has the P column and the note filters) | activity | system; on: ticked as the tab opens;
// source: stored = account.history rows with this type; transactions / bucketUser / bucketFollowUp /
// bucketSystem = worked out by the server from the account (utils/billingAccountHistory.js).
const ACCT_HISTORY_TYPES = Object.freeze([
  { key: 'accountNotes', label: 'Account Notes', kind: 'note', level: 'acct', icon: 'bi-journal-text', tone: 'violet', on: true, source: 'stored' },
  { key: 'guarantorNotes', label: 'Guarantor Notes', kind: 'note', level: 'guar', icon: 'bi-journal-text', tone: 'green', on: true, source: 'stored' },
  { key: 'authCertNotes', label: 'Auth/Cert and Referral Notes', kind: 'note', level: 'authCert', icon: 'bi-journal-text', tone: 'blue', on: true, source: 'stored' },
  { key: 'crm', label: 'CRM', title: 'CRMs', kind: 'note', level: 'acct', icon: 'bi-journal-text', tone: 'teal', on: true, source: 'stored' },
  { key: 'finAssistNotes', label: 'Financial Assistance Notes', kind: 'note', level: 'guar', icon: 'bi-journal-text', tone: 'amber', source: 'stored' },
  { key: 'accountActivities', label: 'Account Activities', kind: 'activity', level: 'acct', icon: 'bi-lightning-charge-fill', tone: 'teal', on: true, source: 'stored' },
  { key: 'bucketActivities', label: 'Bucket Activities', kind: 'activity', level: 'bucket', icon: 'bi-lightning-charge-fill', tone: 'purple', on: true, source: 'bucketUser' },
  { key: 'followUpActivities', label: 'Follow-up Activities', kind: 'activity', level: 'bucket', icon: 'bi-lightning-charge-fill', tone: 'blue', on: true, source: 'bucketFollowUp' },
  { key: 'guarantorActivities', label: 'Guarantor Activities', kind: 'activity', level: 'guar', icon: 'bi-lightning-charge-fill', tone: 'green', on: true, source: 'stored' },
  { key: 'pmtAdj', label: 'Pmt and Adjs', title: 'Payments and Adjustments', kind: 'system', level: 'acct', icon: 'bi-cash-stack', tone: 'green', source: 'transactions' },
  { key: 'accountWq', label: 'Account WQ', title: 'Account Workqueues', kind: 'system', level: 'acct', icon: 'bi-inboxes', tone: 'slate', source: 'stored' },
  { key: 'chargeReviewWq', label: 'Charge Review WQ', title: 'Charge Review Workqueues', kind: 'system', level: 'acct', icon: 'bi-inboxes', tone: 'slate', source: 'stored' },
  { key: 'claimEditWq', label: 'Claim Edit WQ', title: 'Claim Edit Workqueues', kind: 'system', level: 'bucket', icon: 'bi-inboxes', tone: 'slate', source: 'stored' },
  { key: 'adjustmentReviewWq', label: 'Adjustment Review WQ', title: 'Adjustment Review Workqueues', kind: 'system', level: 'acct', icon: 'bi-inboxes', tone: 'slate', source: 'stored' },
  { key: 'bucketSysActs', label: 'Bucket Sys Acts', title: 'Bucket System Actions', kind: 'system', level: 'bucket', icon: 'bi-gear', tone: 'slate', source: 'bucketSystem' },
  { key: 'accountSysActs', label: 'Account Sys Acts', title: 'Account System Actions', kind: 'system', level: 'acct', icon: 'bi-gear', tone: 'slate', source: 'stored' },
  { key: 'guarantorSysActs', label: 'Guarantor Sys Acts', title: 'Guarantor System Actions', kind: 'system', level: 'guar', icon: 'bi-gear', tone: 'slate', source: 'stored' },
  { key: 'auditTrail', label: 'Audit Trail', kind: 'system', level: 'acct', icon: 'bi-shield-check', tone: 'slate', source: 'stored' },
  { key: 'userAccesses', label: 'User Accesses', kind: 'system', level: 'acct', icon: 'bi-person-lock', tone: 'slate', source: 'stored' },
]);
const ACCT_HISTORY_TYPE_KEYS = ACCT_HISTORY_TYPES.map((t) => t.key);
// Users whose entries count as "system generated" (Exclude system generated notes).
const ACCT_HISTORY_SYSTEM_USERS = Object.freeze(['Background', 'Interface']);
// List columns. notesOnly = only in note sections (P = priority note); sortable = header sorts.
const ACCT_HISTORY_COLUMNS = Object.freeze([
  { key: 'priority', label: 'P', notesOnly: true, type: 'icon' },
  { key: 'at', label: 'Date and Time', type: 'datetime', sortable: true },
  { key: 'noteType', label: 'Type' },
  { key: 'summary', label: 'Summary', type: 'wide' },
  { key: 'user', label: 'User' },
  { key: 'level', label: 'Level' },
]);
const ACCT_NOTE_STATUSES = Object.freeze([
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
  { key: 'both', label: 'Both', default: true, all: true }, // all = no status limit
]);
// Note Exclusions box; on = ticked as the tab opens.
const ACCT_NOTE_EXCLUSIONS = Object.freeze([
  { key: 'guarBeforeOpen', label: 'Exclude Guarantor notes created before account creation', on: true },
  { key: 'system', label: 'Exclude system generated notes' },
  { key: 'guarAfterClose', label: 'Exclude Guarantor notes created after account closing', on: true },
  { key: 'expired', label: 'Exclude expired notes', on: true },
  { key: 'nonPriority', label: 'Exclude non-priority notes' },
]);
// Note Filter lookups: field = what is matched; types = the sections it narrows (empty = every note).
const ACCT_NOTE_LOOKUPS = Object.freeze([
  { key: 'accountNoteType', label: 'Account Note Type', field: 'noteType', types: ['accountNotes'] },
  { key: 'guarantorNoteType', label: 'Guarantor Note Type', field: 'noteType', types: ['guarantorNotes'] },
  { key: 'users', label: 'Users', field: 'user', types: [] },
]);
// Facts under an opened row's text (optional = hidden when empty). context: true = shown in an
// opened row but never a reason to open it (every note has a status).
const ACCT_HISTORY_DETAIL = Object.freeze([
  { key: 'statusLabel', label: 'Status', optional: true, context: true },
  { key: 'expiresAt', label: 'Expires', type: 'date', optional: true },
  { key: 'bucket', label: 'Bucket', optional: true },
  { key: 'amount', label: 'Amount', type: 'money', optional: true },
]);
// Icons on the right of an opened row. enabled: false = shown, not working yet.
const ACCT_HISTORY_ROW_ACTIONS = Object.freeze([
  { key: 'goTo', icon: 'bi-arrow-90deg-right', title: 'Go to the source of this entry (not built yet)', enabled: false },
  { key: 'view', icon: 'bi-journal-text', title: 'Open this entry in a window', enabled: true },
]);
// The entry window: header facts, then the full text.
const ACCT_HISTORY_WINDOW = Object.freeze([
  { key: 'when', label: 'Date and Time' },
  { key: 'noteType', label: 'Type' },
  { key: 'user', label: 'User' },
  { key: 'level', label: 'Level' },
  { key: 'statusLabel', label: 'Status', optional: true },
  { key: 'expiresAt', label: 'Expires', optional: true },
  { key: 'bucket', label: 'Bucket', optional: true },
  { key: 'amount', label: 'Amount', type: 'money', optional: true },
  { key: 'summary', label: 'Summary', wide: true },
]);
const ACCT_HISTORY = Object.freeze({
  title: 'Account History',
  pageSize: 50, // rows per section before "Load More"
  // Who a posted payment / adjustment shows as (Pmt and Adjs), by how it was posted.
  txUsers: { era: 'Interface, Remittance', manual: 'Cashier, Front Desk', system: 'Background, User' },
  filters: { label: 'Filters', icon: 'bi-funnel-fill', tone: 'teal' },
  combined: { label: 'History', icon: 'bi-clock-history', tone: 'blue' },
  text: {
    pendingNote: 'Changes will be applied automatically when the section is collapsed',
    typesShown: 'Showing {n} of {total} types',
    noteFiltersApplied: 'Note filters applied',
    datesApplied: 'Entry dates {from} to {to}',
    datesFrom: 'Show entry dates from:',
    datesTo: 'to:',
    anyDate: 'any',
    badRange: 'The start date is after the end date.',
    showTypes: 'Show Activity Types',
    selectAll: 'Select All Types',
    deselectAll: 'Deselect All Types',
    notesOnly: 'Select Notes Only',
    noteFilter: 'Note Filter',
    noteStatus: 'Note Status',
    noteExclusions: 'Note Exclusions',
    combine: 'Combine All Activity Types',
    separate: 'Separate By Activity Type',
    apply: 'Apply',
    restore: 'Restore',
    restoreTitle: 'Back to the starting filters (applied with Apply or when the section is collapsed)',
    loaded: '{n} of {total} loaded',
    loadMore: 'Load More',
    showDetails: 'Show Details',
    hideDetails: 'Hide Details',
    rowDetails: 'Show details of this entry',
    noHistory: 'No history for this activity type',
    noTypes: 'No activity types are ticked. Tick one in Filters.',
    nothingCombined: 'No history matches these filters.',
    priority: 'Priority note',
    lookupSearch: 'Choose a value',
    lookupRemove: 'Remove',
    sortDate: 'Sort by date',
    sectionError: 'This section could not be shown.',
    windowTitle: '{section} - {type}',
    fullText: 'Text',
    noDetail: 'No more details for this entry.',
    close: 'Close',
  },
});

// ---- Claim Edit (opened from a bucket's Invoice #: "View Claim") ----
// The hospital (billing provider) printed on claims: invented demo values.
const BILLING_FACILITY = Object.freeze({
  name: 'CODIVIA TEACHING HOSPITAL',
  street: '1200 HARBOR AVE',
  cityLine: 'SPRINGFIELD IL 627011200',
  payTo: { name: 'CODIVIA TEACHING HOSPITAL', street: 'PO BOX 900150', cityLine: 'SPRINGFIELD IL 627090150' },
  taxId: '841234567',
  npi: '1234567893',
});
// Invoice # menu in the bucket list. copy = copies the invoice number.
const INVOICE_MENU = Object.freeze([
  { key: 'copy', label: 'Copy Invoice {invoice}', icon: 'bi-files', enabled: true },
  { key: 'viewClaim', label: 'View Claim', icon: 'bi-file-earmark-medical', enabled: true },
]);
// Where the claim stands; first match wins (bucket status, then claim events).
const CLAIM_STATES = Object.freeze({
  rejected: { label: 'Rejected Claim', icon: 'bi-x-circle-fill', tone: 'red', errorsNote: 'The payer rejected this claim. It no longer carries the balance.' },
  replaced: { label: 'Replaced Claim', icon: 'bi-files', tone: 'slate', errorsNote: 'A corrected claim replaced this one.' },
  accepted: { label: 'On Accepted Claim', icon: 'bi-check-circle-fill', tone: 'green', errorsNote: 'No active errors. Claim is accepted.' },
  open: { label: 'Claim Not Yet Accepted', icon: 'bi-hourglass-split', tone: 'amber', errorsNote: 'No active errors. Waiting for the payer to accept the claim.' },
});
// Claim events (Recent History / History tab). recent: false = only in the History tab.
const CLAIM_EVENT_TYPES = Object.freeze({
  created: { label: 'Created', icon: 'bi-file-earmark-plus' },
  processed: { label: 'Processed', icon: 'bi-gear' },
  commentAdded: { label: 'Comment Added', icon: 'bi-chat-left-text' },
  errorFound: { label: 'Error Found', icon: 'bi-exclamation-triangle' },
  errorResolved: { label: 'Error Resolved', icon: 'bi-check2-square' },
  filedElectronically: { label: 'Filed Electronically', icon: 'bi-send' },
  accepted: { label: 'Accepted', icon: 'bi-check-circle' },
  rejected: { label: 'Rejected', icon: 'bi-x-circle' },
  replaced: { label: 'Replaced', icon: 'bi-files' },
});
const CLAIM_EVENT_KEYS = Object.keys(CLAIM_EVENT_TYPES);
// Claim Edit screen: tabs, toolbar, cards and wording.
const CLAIM_EDIT = Object.freeze({
  tabs: [
    { key: 'summary', label: 'Summary', ready: true },
    { key: 'paperImage', label: 'Paper Image', ready: true },
    { key: 'electronicImage', label: 'Electronic Image', ready: false },
    { key: 'history', label: 'History', ready: true },
  ],
  toolbar: [
    { key: 'refresh', icon: 'bi-arrow-clockwise', label: 'Refresh Claim', enabled: false, title: 'Nothing to refresh: the claim is read only here' },
    { key: 'editLines', icon: 'bi-pencil', label: 'Edit Claim Lines', enabled: false, title: 'Not built yet' },
    { key: 'claimActions', icon: 'bi-lightning-charge', label: 'Claim Actions', menu: true, enabled: true },
    { key: 'claimErrors', icon: 'bi-exclamation-octagon', label: 'Claim Errors', enabled: true, title: 'Show or hide the Claim Errors panel' },
  ],
  // Claim Actions menu (none built yet: shown so students see what a biller can do here).
  actions: [
    { key: 'resubmit', label: 'Resubmit Claim', enabled: false },
    { key: 'correct', label: 'Send Corrected Claim (TOB xx7)', enabled: false },
    { key: 'void', label: 'Void Claim (TOB xx8)', enabled: false },
    { key: 'hold', label: 'Hold Claim', enabled: false },
    { key: 'print', label: 'Print Claim', enabled: false },
  ],
  cards: {
    summary: { label: 'Claim Summary', icon: 'bi-receipt', tone: 'blue' },
    recent: { label: 'Recent History', icon: 'bi-clock-history', tone: 'amber' },
    system: { label: 'System', icon: 'bi-gear-wide-connected', tone: 'slate' },
    history: { label: 'Claim History', icon: 'bi-clock-history', tone: 'amber' },
  },
  // System card groups: label + fields (keys of the claim view's `system`).
  systemGroups: [
    { key: 'context', label: 'Context', fields: [{ key: 'form', label: 'Form', icon: 'bi-lightning-charge-fill' }, { key: 'payer', label: 'Payer' }, { key: 'plan', label: 'Plan' }, { key: 'pos', label: 'Place of Service' }, { key: 'location', label: 'Location' }, { key: 'department', label: 'Department' }] },
    { key: 'processing', label: 'Claim Processing', fields: [{ key: 'clpId', label: 'CLP ID' }, { key: 'cevId', label: 'CEV ID' }, { key: 'definition', label: 'Claim Definition' }, { key: 'submittedLines', label: 'Submitted Lines' }, { key: 'demand', label: 'Demand Claim?' }, { key: 'queue', label: 'Current Queue' }] },
    { key: 'account', label: 'Account', fields: [{ key: 'accountNo', label: 'Hospital Account ID' }, { key: 'bucketId', label: 'Bucket ID' }, { key: 'bucketType', label: 'Bucket Type' }] },
  ],
  historyColumns: [
    { key: 'at', label: 'Date and Time', type: 'datetime' },
    { key: 'event', label: 'Event' },
    { key: 'comment', label: 'Comment' },
    { key: 'user', label: 'User' },
  ],
  zoom: { start: 90, min: 50, max: 150, step: 10 },
  text: {
    tab: 'Claim Edit',
    bucketType: '{rank} Claim',
    account: 'Account:',
    invoice: 'Invoice:',
    payer: 'Payer:',
    form: 'Form:',
    help: 'Help (not built yet)',
    maximize: 'Maximize',
    restore: 'Restore size',
    close: 'Close Claim Edit',
    back: 'Back',
    forward: 'Forward',
    openClaims: 'Open claims',
    search: 'Search Claim Values',
    searchNone: 'No claim value matches.',
    claimClass: 'Claim class: {value}',
    totalCharges: 'Total Charges',
    mailingAddress: 'Claim Mailing Address',
    invoiceLine: 'Invoice {invoice}',
    yes: 'Yes',
    no: 'No',
    errorsTitle: 'Claim Errors',
    errorsCrumb: 'Claim Edit',
    errorsToggle: 'Show or hide the Claim Errors panel',
    noHistory: 'No claim events.',
    page: 'Page',
    of: 'of {n}',
    prevPage: 'Previous page',
    nextPage: 'Next page',
    notForSubmission: 'This paper image of an electronic claim is not for submission.',
    paperNote: 'This paper image of a paper claim shows what was printed.',
    zoom: 'Zoom:',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fitWidth: 'Fit to width',
    imageTitle: 'UB-04 Claim Image',
    notBuilt: 'This screen is not built yet.',
    notFound: 'This claim was not found on the account.',
    copied: 'Invoice number copied',
  },
});
// UB-04 (CMS-1450) form locators drawn on the Paper Image, with their printed captions.
const UB04 = Object.freeze({
  lines: 22, // service line rows on one page
  fl: {
    1: '1', 2: '2', 3: '3a PAT. CNTL #', '3b': 'b. MED. REC. #', 4: '4 TYPE OF BILL', 5: '5 FED. TAX NO.', 6: '6 STATEMENT COVERS PERIOD', from: 'FROM', through: 'THROUGH', 7: '7',
    8: '8 PATIENT NAME', 9: '9 PATIENT ADDRESS', 10: '10 BIRTHDATE', 11: '11 SEX', 12: '12 DATE', admission: 'ADMISSION', 13: '13 HR', 14: '14 TYPE', 15: '15 SRC', 16: '16 DHR', 17: '17 STAT',
    38: '38', 39: '39 VALUE CODES', code: 'CODE', amount: 'AMOUNT',
    42: '42 REV. CD.', 43: '43 DESCRIPTION', 44: '44 HCPCS / RATE / HIPPS CODE', 45: '45 SERV. DATE', 46: '46 SERV. UNITS', 47: '47 TOTAL CHARGES', 48: '48 NON-COVERED CHARGES', 49: '49',
    page: 'PAGE', of: 'OF', creation: 'CREATION DATE', totals: 'TOTALS',
    50: '50 PAYER NAME', 51: '51 HEALTH PLAN ID', 52: '52 REL. INFO', 53: '53 ASG. BEN.', 54: '54 PRIOR PAYMENTS', 55: '55 EST. AMOUNT DUE', 56: '56 NPI',
    58: "58 INSURED'S NAME", 59: '59 P. REL', 60: "60 INSURED'S UNIQUE ID", 61: '61 GROUP NAME', 62: '62 INSURANCE GROUP NO.',
    63: '63 TREATMENT AUTHORIZATION CODES', 66: '66 DX', 67: '67 PRINCIPAL / OTHER DIAGNOSIS CODES', 76: '76 ATTENDING', npi: 'NPI', last: 'LAST', first: 'FIRST',
  },
});

// Cards of the bucket Overview, per column, in order.
const BUCKET_OVERVIEW = Object.freeze({
  left: [
    { key: 'bucketOverview', label: 'Bucket Overview', icon: 'bi-clipboard-data', tone: 'blue' },
    { key: 'followUps', label: 'Open Follow-Ups', icon: 'bi-people-fill', tone: 'red' },
    { key: 'claims', label: 'Claims', icon: 'bi-file-earmark-text', tone: 'purple' },
    { key: 'filingOrder', label: 'Claim Filing Order', icon: 'bi-signpost-split', tone: 'magenta' },
  ],
  right: [
    { key: 'balances', label: 'Bucket Balances', icon: 'bi-cash-stack', tone: 'green' },
    { key: 'expected', label: 'Expected Reimbursement', icon: 'bi-calculator', tone: 'blue' },
    { key: 'history', label: 'Recent History', icon: 'bi-clock-history', tone: 'slate' },
  ],
});

// Follow-up (variance) statuses. open: false = only listed with "Show All".
const FOLLOWUP_STATUSES = Object.freeze([
  { key: 'created', label: 'Created', icon: 'bi-asterisk', open: true },
  { key: 'inProgress', label: 'In Progress', icon: 'bi-hourglass-split', open: true },
  { key: 'resolved', label: 'Resolved', icon: 'bi-check-circle-fill', open: false },
]);
const FOLLOWUP_STATUS_KEYS = FOLLOWUP_STATUSES.map((s) => s.key);

// Cards of the bucket Follow-up tab, right of the variance list, in order. {kind} = the variance kind.
const BUCKET_FOLLOWUP = Object.freeze([
  { key: 'varianceOverview', label: '{kind} Overview', icon: 'bi-clipboard-pulse', tone: 'blue' },
  { key: 'reimbursementSummary', label: 'Reimbursement Summary', icon: 'bi-calculator', tone: 'blue' },
  { key: 'expectedDetails', label: 'Expected Reimbursement Details', icon: 'bi-cash-stack', tone: 'green' },
]);

// Service line table of Expected Reimbursement Details: the two header groups and their columns.
const SERVICE_LINE_GROUPS = Object.freeze([
  {
    label: 'Service Line Information',
    columns: [
      { key: 'line', label: 'Clm Ln' },
      { key: 'revCode', label: 'Rev Code' },
      { key: 'hcpcs', label: 'HCPCS' },
      { key: 'mods', label: 'Mods' },
      { key: 'svcDate', label: 'Svc Date', type: 'date' },
      { key: 'qty', label: 'Quan...', type: 'num' },
      { key: 'billed', label: 'Billed', type: 'money' },
      { key: 'allowed', label: 'Expected Allowed', type: 'money', strong: true },
    ],
  },
  { label: 'Expected Reimbursement', icon: 'bi-cash-stack', columns: [{ key: 'mechanism', label: 'Payment Mechanism and Rates', type: 'rates' }] },
]);

// Legend shown when hovering a line's "Payment Mechanism and Rates": the contract pricing methods
// the line uses (line.methods) and the pricing extensions (custom pricing programs, line.extensions).
const PRICING_METHODS = Object.freeze({
  notPaid: { abbr: 'Not Paid', name: 'None', desc: 'Not Paid, may be packaged or not covered' },
  pctBilled: { abbr: '% Billed', name: 'Percent of Billed', desc: 'Paid as a percentage of the billed charge' },
  feeSched: { abbr: 'Fee Sched', name: 'Fee Schedule', desc: 'Paid from the contract fee schedule for the code' },
  apc: { abbr: 'APC', name: 'Ambulatory Payment Classification', desc: 'Paid by the APC group of the service' },
  caseRate: { abbr: 'Case Rate', name: 'Case Rate', desc: 'One fixed amount for the whole visit' },
  perDiem: { abbr: 'Per Diem', name: 'Per Diem', desc: 'Fixed amount for each day of the stay' },
  prcExt: { abbr: 'Prc Ext', name: 'Pricing Extension', desc: 'Paid by a Pricing Extension' },
});
const PRICING_EXTENSIONS = Object.freeze({
  41374: 'HB XR PRC - Lesser Of Terms Or Total Billed Amount',
});
const RATE_LEGEND = Object.freeze({
  methodColumns: [
    { key: 'abbr', label: 'Abbreviation' },
    { key: 'name', label: 'Method Name' },
    { key: 'desc', label: 'Description' },
  ],
  extensionColumns: [
    { key: 'id', label: 'Extension #' },
    { key: 'desc', label: 'Description' },
  ],
});

// Variance kind from the sign of (expected allowed - payer allowed), when the follow-up has none.
const VARIANCE_KINDS = Object.freeze({ under: 'Underpayment', over: 'Overpayment' });

// Account sidebar balance parts (account.balances keys).
const SIDE_BALANCES = Object.freeze([
  { key: 'prebilled', label: 'Pre:' },
  { key: 'insurance', label: 'Ins:' },
  { key: 'selfPay', label: 'SP:' },
]);

// Fields of one coverage in Claim Filing Order. type: verify = link + last verified; effective = date range.
const COVERAGE_FIELDS = Object.freeze([
  { key: 'subscriberId', label: 'Subscriber ID' },
  { key: 'memberId', label: 'Member ID' },
  { key: 'verifyStatus', label: 'Status', type: 'verify' },
  { key: 'group', label: 'Group' },
  { key: 'effective', label: 'Effective Dates', type: 'effective' },
]);

// Bucket Balances card: groups, their lines (bucket.balances keys) and a subtotal each.
const BALANCE_GROUPS = Object.freeze([
  { key: 'initial', label: 'Initial Balance', lines: [{ key: 'charges', label: 'Charges:' }, { key: 'priorCredits', label: 'Prev credits:' }] },
  { key: 'payments', label: 'Payments/Refunds', lines: [{ key: 'payments', label: 'Payments:' }, { key: 'refunds', label: 'Refunds:' }] },
  { key: 'adjustments', label: 'Adjustments', lines: [{ key: 'contractual', label: 'Contractual:' }, { key: 'otherAdj', label: 'Other:' }] },
]);

// Reimbursement Summary card: what the contract expected vs what the payer did (follow-up summary keys).
const SUMMARY_GROUPS = Object.freeze([
  { key: 'expected', label: 'Expected', cells: [{ key: 'expectedBilled', label: 'Billed' }, { key: 'expectedAllowed', label: 'Allowed' }] },
  {
    key: 'payer',
    label: 'Payer',
    cells: [
      { key: 'payerBilled', label: 'Billed' },
      { key: 'payerAllowed', label: 'Allowed' },
      { key: 'denied', label: 'Denied' },
      { key: 'patResp', label: 'Pat Resp' },
    ],
  },
]);

// ---- Tx Inquiry (every transaction posted to the hospital account) ----
const TX_TYPES = Object.freeze(['charge', 'payment', 'refund', 'adjustment']);

// Check boxes above the sections. default = state when Tx Inquiry opens; bucketDefault = state in a
// bucket's Transactions tab when it differs.
const TX_OPTIONS = Object.freeze([
  { key: 'separateAdjustments', label: 'Show Adjustments Separately', default: true },
  { key: 'viewAll', label: 'View All Transactions', default: true, bucketDefault: false }, // with reversal pairs
]);

// Section actions on selected transactions. enabled: false until posting is built.
const TX_ACTIONS = Object.freeze({
  reverse: { label: 'Reverse', icon: 'bi-arrow-counterclockwise', enabled: false },
  transfer: { label: 'Transfer', icon: 'bi-arrow-left-right', enabled: false },
  refund: { label: 'Refund', icon: 'bi-cash-coin', enabled: false },
});

// Columns of payment / adjustment rows. type: date, money, payer, source, procedure.
// reversal = the row that cancels an earlier transaction (shown joined to it).
const TX_TYPE_ICONS = Object.freeze({ charge: 'bi-tag', payment: 'bi-cash', refund: 'bi-arrow-return-left', adjustment: 'bi-sliders', reversal: 'bi-arrow-counterclockwise' });
// sortable: the header sorts the rows (a reversal pair moves as one).
const TX_PAYMENT_COLUMNS = Object.freeze([
  { key: 'type', label: '', type: 'icon' },
  { key: 'depDate', label: 'Dep Date', type: 'date', link: true, sortable: true },
  { key: 'postDate', label: 'Post Date', type: 'date', link: true, sortable: true },
  { key: 'procedure', label: 'Procedure', type: 'procedure', sortable: true },
  { key: 'payer', label: 'Payer', type: 'payer', sortable: true },
  { key: 'source', label: 'Source', type: 'source', sortable: true },
  { key: 'amount', label: 'Amount', type: 'money', link: true, sortable: true },
]);
const TX_ADJUSTMENT_COLUMNS = Object.freeze([TX_PAYMENT_COLUMNS[0], { key: 'svcDate', label: 'Svc Date', type: 'date', link: true, sortable: true }, ...TX_PAYMENT_COLUMNS.slice(2)]);

// Sections, in order. types = transaction types listed; groupable = charges grouping bar.
// separate: true = only when "Show Adjustments Separately" is on; combined: true = only when it is off.
// system: true = only system adjustments (they move liability between buckets, e.g. prebilled →
// insurance; not write-offs); every other section leaves them out. tools = tool buttons shown
// (select, filters, export); sort = starting sort { key, dir }.
const TX_SECTIONS = Object.freeze([
  { key: 'charges', label: 'Charges', icon: 'bi-tags-fill', tone: 'blue', types: ['charge'], groupable: true, actions: [] },
  { key: 'payments', label: 'Payments and Refunds', icon: 'bi-cash-stack', tone: 'green', types: ['payment', 'refund'], actions: ['reverse', 'transfer', 'refund'], tools: ['select', 'filters', 'export'], columns: TX_PAYMENT_COLUMNS, sort: { key: 'depDate', dir: 'asc' }, separate: true },
  { key: 'adjustments', label: 'Adjustments', icon: 'bi-sliders', tone: 'green', types: ['adjustment'], actions: ['reverse', 'transfer'], tools: ['select', 'filters', 'export'], columns: TX_ADJUSTMENT_COLUMNS, sort: { key: 'svcDate', dir: 'asc' }, separate: true },
  { key: 'paymentsAdjustments', label: 'Payments and Adjustments', icon: 'bi-cash-stack', tone: 'green', types: ['payment', 'refund', 'adjustment'], actions: ['reverse', 'transfer', 'refund'], tools: ['select', 'filters', 'export'], columns: TX_PAYMENT_COLUMNS, sort: { key: 'postDate', dir: 'asc' }, combined: true },
  { key: 'systemAdjustments', label: 'System Adjustments', icon: 'bi-diagram-3', tone: 'slate', types: ['adjustment'], system: true, actions: [], tools: ['export'], columns: TX_ADJUSTMENT_COLUMNS, sort: { key: 'svcDate', dir: 'asc' } },
]);

// Charges "Group by" choices and the columns each shows. more: true = listed under "Other".
// key = how charges are grouped (field names of a charge; detail = one row per charge).
const TX_CHARGE_GROUPS = Object.freeze([
  {
    key: 'revCode',
    label: 'Revenue Code',
    columns: [
      { key: 'revCode', label: 'Revenue Code', link: true, sortable: true },
      { key: 'revDesc', label: 'Description', upper: true, sortable: true },
      { key: 'qty', label: 'Qty', type: 'num', sortable: true },
      { key: 'amount', label: 'Total Amount', type: 'money', sortable: true },
    ],
  },
  {
    key: 'hcpcs',
    label: 'CPT®/HCPCS Code',
    columns: [
      { key: 'hcpcs', label: 'CPT®/HCPCS', link: true, sortable: true },
      { key: 'procDesc', label: 'Description', sortable: true },
      { key: 'qty', label: 'Qty', type: 'num', sortable: true },
      { key: 'amount', label: 'Total Amount', type: 'money', sortable: true },
    ],
  },
  {
    key: 'svcDate',
    label: 'Svc Date',
    columns: [
      { key: 'svcDate', label: 'Svc Date', type: 'date', link: true, sortable: true },
      { key: 'count', label: 'Charges', type: 'num', sortable: true },
      { key: 'qty', label: 'Qty', type: 'num', sortable: true },
      { key: 'amount', label: 'Total Amount', type: 'money', sortable: true },
    ],
  },
  {
    key: 'svcDatePx',
    label: 'Svc Date - Px',
    columns: [
      { key: 'svcDate', label: 'Svc Date', type: 'date', link: true, sortable: true },
      { key: 'procCode', label: 'Procedure', sortable: true },
      { key: 'procDesc', label: 'Description', sortable: true },
      { key: 'qty', label: 'Qty', type: 'num', sortable: true },
      { key: 'amount', label: 'Total Amount', type: 'money', sortable: true },
    ],
  },
  {
    key: 'detail',
    label: 'Each charge',
    more: true,
    columns: [
      { key: 'svcDate', label: 'Svc Date', type: 'date', link: true, sortable: true },
      { key: 'postDate', label: 'Post Date', type: 'date', sortable: true },
      { key: 'revCode', label: 'Rev Code', sortable: true },
      { key: 'hcpcs', label: 'CPT®/HCPCS', sortable: true },
      { key: 'procDesc', label: 'Description', sortable: true },
      { key: 'qty', label: 'Qty', type: 'num', sortable: true },
      { key: 'amount', label: 'Amount', type: 'money', sortable: true },
    ],
  },
]);

// ---- Transaction menu + Transaction Detail (Tx Inquiry) ----
// Menu when a payment / adjustment date is clicked; '|' = separator. enabled: false until built.
const TX_MENU_ITEMS = Object.freeze({
  detail: { label: 'Detail', enabled: true },
  remitImage: { label: 'Remit Image', enabled: false },
  transfer: { label: 'Transfer', enabled: false },
  refund: { label: 'Refund', enabled: false },
  reverse: { label: 'Reverse', enabled: false },
});
// reversed = an original that was reversed, reversal = the reversing row, system = system adjustment:
// none of them can be transferred or reversed again.
const TX_ROW_MENU = Object.freeze({
  payment: ['detail', 'remitImage', '|', 'transfer', 'refund', '|', 'reverse'],
  refund: ['detail', '|', 'transfer', '|', 'reverse'],
  adjustment: ['detail', '|', 'transfer', '|', 'reverse'],
  reversed: ['detail'],
  reversal: ['detail'],
  system: ['detail'],
});

// Sections of the detail window per transaction type. collapsed: true = closed when it opens;
// needs = a detail list the section shows (remittance lines), hidden when the transaction has none
// (e.g. a patient payment taken at the front desk has no 835).
const TX_DETAIL_SECTIONS = Object.freeze({
  payment: [
    { key: 'summary', label: 'Summary', icon: 'bi-card-list', tone: 'blue' },
    { key: 'paymentAmounts', label: 'Payment Amounts', icon: 'bi-cash', tone: 'green', needs: 'lines' },
    { key: 'remitCodes', label: 'Remit Codes', icon: 'bi-upc', tone: 'amber', needs: 'lines' },
    { key: 'paymentActions', label: 'Payment Actions', icon: 'bi-lightning-charge-fill', tone: 'amber', needs: 'lines' },
    { key: 'serviceLines', label: 'Service Line Details', icon: 'bi-list-ol', tone: 'violet', needs: 'lines' },
    { key: 'contractualCalc', label: 'Contractual Adjustment Calculation', icon: 'bi-calculator', tone: 'violet', collapsed: true, needs: 'lines' },
    { key: 'finClass', label: 'Financial Classification', icon: 'bi-bank', tone: 'slate', collapsed: true },
  ],
  refund: [
    { key: 'summary', label: 'Summary', icon: 'bi-card-list', tone: 'blue' },
    { key: 'finClass', label: 'Financial Classification', icon: 'bi-bank', tone: 'slate', collapsed: true },
  ],
  adjustment: [
    { key: 'summary', label: 'Summary', icon: 'bi-card-list', tone: 'blue' },
    { key: 'finClass', label: 'Financial Classification', icon: 'bi-bank', tone: 'slate', collapsed: true },
  ],
});

// Header band colour per type.
const TX_DETAIL_TONES = Object.freeze({ payment: 'green', refund: 'red', adjustment: 'violet', charge: 'blue' });

// How a payment arrived (detail.method / detail.origin) → subtitle words.
const PAYMENT_METHODS = Object.freeze({ check: 'Check Payment', eft: 'EFT Payment', card: 'Card Payment', cash: 'Cash Payment' });
const PAYMENT_ORIGINS = Object.freeze({ era: 'posted from Electronic Remittance', manual: 'posted manually', lockbox: 'posted from lockbox', portal: 'posted from the patient portal' });

// Summary fields per type (keys of the server-built detail.summary). blank = empty cell to keep the grid;
// optional = left out when empty (reversal link).
const TX_SUMMARY_FIELDS = Object.freeze({
  payment: [
    { key: 'reversal', label: 'Reversal', wide: true, optional: true },
    { key: 'payerOnPayment', label: 'Payer on Payment' },
    { key: 'postedTo', label: 'Posted To' },
    { key: 'paymentInvoice', label: 'Payment Invoice #' },
    { key: 'bucketInvoice', label: 'Bucket Invoice #' },
    { key: 'checkAmount', label: 'Total Check Amount', type: 'money' },
    { key: 'blank1', blank: true },
    { key: 'reference', label: 'Reference #' },
    { key: 'icn', label: 'ICN #', optional: true }, // payer remittances only
    { key: 'account', label: 'Account' },
    { key: 'blank2', blank: true },
    { key: 'comment', label: 'Comment', wide: true },
  ],
  refund: [
    { key: 'reversal', label: 'Reversal', wide: true, optional: true },
    { key: 'payerOnPayment', label: 'Payer' },
    { key: 'postedTo', label: 'Posted To' },
    { key: 'reference', label: 'Reference #' },
    { key: 'account', label: 'Account' },
    { key: 'comment', label: 'Comment', wide: true },
  ],
  adjustment: [
    { key: 'reversal', label: 'Reversal', wide: true, optional: true },
    { key: 'kind', label: 'Adjustment Kind', wide: true },
    { key: 'payerOnPayment', label: 'Payer' },
    { key: 'postedTo', label: 'Posted To' },
    { key: 'bucketInvoice', label: 'Bucket Invoice #' },
    { key: 'account', label: 'Account' },
    { key: 'comment', label: 'Comment', wide: true },
  ],
});

// Payment Amounts grid (keys of detail.amounts; not allowed and patient responsibility are worked out).
const PAYMENT_AMOUNT_FIELDS = Object.freeze([
  { key: 'billed', label: 'Billed' },
  { key: 'allowed', label: 'Allowed' },
  { key: 'notAllowed', label: 'Not Allowed' },
  { key: 'denied', label: 'Denied' },
  { key: 'insWriteOff', label: 'Ins Write-off' },
  { key: 'deductible', label: 'Deductible' },
  { key: 'coinsurance', label: 'Coinsurance' },
  { key: 'copay', label: 'Copay' },
  { key: 'nonCovered', label: 'Non Covered' },
  { key: 'patResp', label: 'Patient Responsibility', zero: true },
]);

// 835 claim adjustment group codes and reason codes (CARC, X12 list; common ones).
const REMIT_GROUPS = Object.freeze({ CO: 'Contractual Obligation', PR: 'Patient Responsibility', OA: 'Other Adjustment', PI: 'Payer Initiated Reduction' });
const CARC = Object.freeze({
  1: 'Deductible amount',
  2: 'Coinsurance amount',
  3: 'Co-payment amount',
  16: 'Claim/service lacks information or has submission/billing error(s)',
  18: 'Exact duplicate claim/service',
  45: 'Charge exceeds fee schedule/maximum allowable or contracted/legislated fee arrangement',
  50: 'Non-covered: not deemed a medical necessity by the payer',
  96: 'Non-covered charge(s)',
  97: 'Benefit included in the payment/allowance for another service/procedure already adjudicated',
  204: 'Service/equipment/drug not covered under the patient\'s current benefit plan',
});

// Remittance Advice Remark Codes (RARC, X12) the demo remittances use, with their meaning.
const RARC = Object.freeze({
  M15: 'Separately billed services/tests have been bundled as they are considered components of the same procedure.',
  N130: 'Consult plan benefit documents/guidelines for information about restrictions for this service.',
  MA130: 'Your claim contains incomplete and/or invalid information, and no appeal rights are afforded because the claim is unprocessable. Submit a new claim with the complete/correct information.',
  N290: 'Missing/incomplete/invalid rendering provider primary identifier.',
});

// Payment posting action codes (stored on the payment in the real system) and which remit group drives which.
const PAYMENT_ACTIONS = Object.freeze({
  1: 'Not Allowed Adjustment',
  2: 'Next Responsible Party',
  3: 'Claim Denied',
  7: 'Allowance Discrepancy',
});
const REMIT_GROUP_ACTION = Object.freeze({ CO: 1, OA: 1, PI: 1, PR: 2 });
const PAYMENT_ACTION_RESULTS = Object.freeze({
  noNewAdjustment: 'No new adjustment posted',
  adjustmentPosted: 'Adjustment posted: {amount}',
  variance: '{kind} of {amount} sent to follow-up',
  nextParty: '{amount} moved to the next responsible party',
  denied: '{amount} denied',
});

// Service Line Details columns (from the 835 service lines; not allowed is worked out).
const TX_LINE_COLUMNS = Object.freeze([
  { key: 'revCode', label: 'Rev Cd' },
  { key: 'hcpcs', label: 'HCPCS' },
  { key: 'mods', label: 'Mod' },
  { key: 'svcDate', label: 'Svc Dt', type: 'date' },
  { key: 'billed', label: 'Billed', type: 'money' },
  { key: 'allowed', label: 'Allowed', type: 'money' },
  { key: 'notAllowed', label: 'Not Allowed', type: 'money' },
  { key: 'eobAmt', label: 'EOB Amt', type: 'money' },
  { key: 'paid', label: 'Paid', type: 'money' },
  { key: 'reasons', label: 'Rsn Cds', type: 'codes' },
]);

// Contractual Adjustment Calculation lines (keys of detail.contractual). op = sign shown before.
const CONTRACTUAL_CALC = Object.freeze([
  { key: 'billed', label: 'Billed charges' },
  { key: 'payerAllowed', label: 'Allowed by payer', op: '−' },
  { key: 'payerNotAllowed', label: 'Not allowed by payer', op: '=', total: true },
  { key: 'expectedAllowed', label: 'Expected allowed (contract)' },
  { key: 'contractual', label: 'Contractual adjustment (billed − expected)', total: true },
  { key: 'alreadyPosted', label: 'Contractual already posted on the bucket' },
  { key: 'newAdjustment', label: 'New adjustment posted by this payment', total: true },
  { key: 'variance', label: 'Left as a variance (expected − payer allowed)', total: true },
]);
const WRITE_OFF_BASIS = Object.freeze({
  expected: 'The write-off was posted from expected reimbursement, so the payer\'s larger not-allowed amount is not written off again; the gap stays open as a variance.',
  payer: 'The write-off follows the payer\'s not-allowed amount.',
  manual: 'The write-off was posted manually.',
});

// Financial Classification fields (keys of detail.finClass) and where a transaction's class comes from.
const FIN_CLASS_FIELDS = Object.freeze([
  { key: 'txFinClass', label: 'Transaction financial class' },
  { key: 'source', label: 'Taken from' },
  { key: 'payer', label: 'Payer' },
  { key: 'plan', label: 'Benefit plan' },
  { key: 'accountFinClass', label: 'Account financial class' },
  { key: 'accountClass', label: 'Account class' },
  { key: 'primaryPayer', label: 'Primary payer' },
  { key: 'repostedFrom', label: 'Reposted from transaction' },
]);
const FIN_CLASS_SOURCES = Object.freeze({
  payer: 'The payer named on the transaction when it was posted',
  selfPay: 'No payer named when posting, so self-pay',
  bucket: 'The financial class of the liability bucket',
  account: 'The hospital account',
});

// ---- Reimbursement (bucket tab) ----
const BUCKET_REIMBURSEMENT = Object.freeze([
  { key: 'reimbursementOverview', label: 'Reimbursement Summary', icon: 'bi-calculator', tone: 'blue' },
  { key: 'expectedDetails', label: 'Expected Reimbursement Details', icon: 'bi-cash-stack', tone: 'green' },
]);

// Reimbursement Summary groups (keys of the worked-out bucket.reimbursement).
const REIMBURSEMENT_GROUPS = Object.freeze([
  { key: 'expected', label: 'Expected', cells: [{ key: 'billed', label: 'Billed' }, { key: 'allowed', label: 'Allowed' }, { key: 'notAllowed', label: 'Not Allowed' }] },
  {
    key: 'payer',
    label: 'Payer',
    cells: [
      { key: 'billed', label: 'Billed' },
      { key: 'allowed', label: 'Allowed' },
      { key: 'notAllowed', label: 'Not Allowed' },
      { key: 'denied', label: 'Denied' },
      { key: 'patResp', label: 'Pat Resp' },
    ],
  },
  { key: 'posted', label: 'Posted', cells: [{ key: 'paid', label: 'Paid' }, { key: 'writeOff', label: 'Write-Off' }] },
]);

// Where the contractual write-off was posted from (bucket.remit.writeOffFrom).
const WRITE_OFF_SOURCES = Object.freeze({
  expected: 'Auto W/O posted from expected',
  payer: 'Auto W/O posted from payer allowed',
  manual: 'W/O posted manually',
});

// Every other piece of wording on the billing screens.
const BILLING_TEXT = Object.freeze({
  claimsTitle: 'My Claims',
  brand: 'CODIVIA',
  badge: 'Billing',
  itemLabel: 'accounts',
  acceptedOn: 'Accepted on {date}',
  receivedOn: 'Received by payer on {date}',
  channel: '({channel})',
  statusCreated: '{status} (Created on {date})',
  invoiceLink: 'Invoice #{invoice}',
  notePrefix: 'Note: {note}',
  lastVerified: '(Last verified on {date})',
  effectiveFrom: 'From {date}',
  effectiveTo: 'to {date}',
  aria: {
    clearSearch: 'Clear search',
    collapse: 'Collapse',
    expand: 'Expand',
    accountTabs: 'Account tabs',
    bucketTabs: 'Bucket tabs',
    account: 'Account',
    variances: 'Variances',
  },
  noAccess: 'Billing is not turned on for your account. Ask your administrator.',
  claimsIntro: 'Hospital accounts waiting for billing work. Open one to work it in the billing workarea.',
  searchPlaceholder: 'Search account, patient, invoice, payer…',
  resultCount: '{n} accounts',
  empty: 'No accounts yet.',
  notBuilt: 'This screen is not built yet.',
  back: 'Back',
  prevSequence: 'Previous Sequence',
  nextSequence: 'Next Sequence',
  showRejected: 'Show Rejected/Replaced',
  claimSequence: 'Claim Sequence',
  bucketActivities: 'Bucket Activities',
  accountsOf: '{n} of {total} Accounts',
  balances: 'Balances',
  coverages: 'Coverages',
  guarantor: 'Guarantor',
  notifDate: 'Notif Date',
  dischargeDept: 'Discharge Department',
  total: 'Total',
  finClass: 'Fin Class',
  deadlines: 'Deadlines',
  daysToAppeal: '{n} days to submit appeal',
  openVariances: 'Open Variances',
  varianceAmt: 'Variance amt',
  daysAppealLabel: 'Days to appeal',
  billedAmt: 'Billed amt',
  claimClass: 'Claim class',
  associatedInvoices: 'Associated Invoice Numbers',
  viewCoverages: 'View Coverages on Account',
  viewReimbursement: 'View Reimbursement Details',
  expectedAllowed: 'Expected Allowed',
  billed: 'Billed',
  notAllowed: 'Not Allowed',
  contract: 'Contract',
  balance: 'Balance',
  recentHistoryNote: 'Showing the recent notable events.',
  viewFullHistory: 'View Full History',
  noHistory: 'No events to display.',
  showLast: 'Show last:',
  advancedFilters: 'Advanced Filters',
  allUsers: 'All users',
  historySearch: 'Search event, detail or user…',
  resetFilters: 'Reset Filters',
  expandAll: 'Expand All',
  collapseAll: 'Collapse All',
  none: 'None',
  // Tx Inquiry
  groupBy: 'Group by:',
  groupMore: 'Other',
  selectAll: 'Select All',
  deselectAll: 'Deselect All',
  filters: 'Filters',
  export: 'Export',
  totalCount: 'Total ({n})',
  filterText: 'Filter by procedure, payer or source…',
  allPayers: 'All payers',
  clearFilters: 'Clear',
  noTransactions: 'No transactions.',
  openFollowUp: 'Open follow-up on this bucket',
  reversedTag: 'Reversed',
  actionNotBuilt: 'Posting is not built yet.',
  checkFor: 'Check #{n}',
  reversesTx: 'Reverses transaction #{n} posted {date}',
  reversedByTx: 'Reversed by transaction #{n} posted {date}',
  systemAdjKind: 'System adjustment: moves liability between buckets',
  normalAdjKind: 'Adjustment (write-off / correction)',
  rearrangeColumns: 'Rearrange columns (not built yet)',
  sortBy: 'Sort by {col}',
  // Transaction Detail window
  detailTitle: 'Details for Transaction',
  viewHistory: 'View History',
  viewRemitImage: 'View Remit Image',
  expandDetails: 'Expand Details',
  collapseDetails: 'Collapse Details',
  remitCode: 'Remit Code',
  actionsCol: 'Actions',
  amountCol: 'Amount',
  actionsPerformed: 'Actions Performed',
  actionResult: 'Result',
  postedTotal: 'Posted Total',
  lineAdjustments: 'Adjustments on this line',
  remarkCodes: 'Remark codes',
  linesUsing: 'Service lines with this code',
  noRemitCodes: 'No remit codes.',
  noActions: 'No posting actions.',
  depDt: 'Dep Dt',
  postDt: 'Post Dt',
  svcDt: 'Svc Dt',
  firstTx: 'First transaction',
  prevTx: 'Previous transaction',
  nextTx: 'Next transaction',
  lastTx: 'Last transaction',
  close: 'Close',
  primaryRank: { 1: 'Primary', 2: 'Secondary', 3: 'Tertiary' },
  postedToInsurance: '{rank} Insurance - {payer}',
  postedToBucket: '{bucket} - {name}',
  guarantorOnPayment: '{name} [{id}] (Guarantor)',
  // Reimbursement tab
  expectedAllowedBig: 'Expected Allowed',
  // Follow-up tab
  showAll: 'Show All',
  followUpActivities: 'Follow-up Activities',
  variances: 'Variances',
  varAmt: 'Var amt',
  owningArea: 'Owning area',
  createdOnShort: 'Created ({date})',
  noVariances: 'No open variances on this bucket.',
  currentOwningArea: 'Current owning area',
  owningUser: 'Owning user',
  payment: 'Payment',
  remittanceImage: 'Remittance Image',
  createdOn: 'Created on {date}',
  invoiceNo: 'Invoice #',
  source: 'Source',
  icn: 'ICN',
  dateReceived: 'Date Received',
  varianceAmount: 'Variance amount',
  daysToAppealShort: '{n} days to appeal',
  paymentsContributing: 'Payments Contributing To This Variance',
  noPayments: 'No payments recorded.',
  invoiceForm: 'Invoice #{invoice} ({form})',
  expectedAllowedShort: 'Expected allowed',
  expectedAsOf: 'Expected amounts as of',
  noServiceLines: 'No service lines.',
  dash: '—',
  // Claims list columns
  listColumns: [
    { key: 'accountNo', label: 'Account' },
    { key: 'patient', label: 'Patient' },
    { key: 'encounter', label: 'Encounter' },
    { key: 'serviceDate', label: 'Service date', type: 'date' },
    { key: 'payer', label: 'Primary payer' },
    { key: 'status', label: 'Status' },
    { key: 'balance', label: 'Balance', type: 'money' },
  ],
});

const BILLING_CURRENCY = 'USD';

// Biller dashboard. Tiles: key = figure of GET /billing/dashboard `totals`; caption {x} = another total.
const BILLING_DASHBOARD = Object.freeze({
  attentionRows: 8, // follow-ups listed under "Needs attention"
  tiles: [
    { key: 'accounts', label: 'My claims', caption: 'hospital accounts to work' },
    { key: 'openClaims', label: 'Open claims', caption: 'of {claims} insurance claims' },
    { key: 'balance', label: 'Balance to collect', caption: 'across all accounts', type: 'money' },
    { key: 'openFollowUps', label: 'Open follow-ups', caption: '{underpaid} underpaid', captionType: 'money' },
  ],
  attentionColumns: [
    { key: 'accountNo', label: 'Account' },
    { key: 'patient', label: 'Patient' },
    { key: 'payer', label: 'Payer' },
    { key: 'kind', label: 'Follow-up' },
    { key: 'amount', label: 'Amount', type: 'money' },
    { key: 'appealDays', label: 'Appeal by', type: 'days' },
  ],
  statusColumns: [
    { key: 'label', label: 'Claim status' },
    { key: 'count', label: 'Claims', type: 'num' },
    { key: 'balance', label: 'Balance', type: 'money' },
  ],
  payerColumns: [
    { key: 'payer', label: 'Payer' },
    { key: 'count', label: 'Claims', type: 'num' },
    { key: 'balance', label: 'Balance', type: 'money' },
  ],
  text: {
    welcome: 'Welcome back, {name}',
    intro: 'Your hospital claims, what is still owed on them and what needs follow-up.',
    openClaims: 'Go to My Claims',
    attention: 'Needs attention',
    attentionEmpty: 'No open follow-ups.',
    status: 'Claims by status',
    payer: 'Balance by payer',
    balances: 'Balance by bucket',
    empty: 'No claims yet.',
    noPayer: 'No payer',
    daysLeft: '{n} days left',
    dayLeft: '1 day left',
    due: 'Due now or passed',
  },
});

// Biller's Certificate page. Certificates are issued once billing claims are audited (not built yet).
const BILLING_CERTIFICATE = Object.freeze({
  title: 'Certificate',
  issuedIntro: 'Your issued medical billing certificates. Download a copy as PDF.',
  lockedIntro: 'Your medical billing certificate appears here once you have earned it.',
  lockedTitle: 'No certificate yet',
  lockedText: 'It is earned from claims you have worked and had audited.',
});

// Biller's My Purchases page.
const BILLING_PURCHASES = Object.freeze({
  title: 'My Purchases',
  subtitle: 'The medical billing packages you bought and when they end.',
  myTitle: 'What you bought',
  mySubtitle: 'Your medical billing packages.',
  empty: 'No medical billing purchases yet.',
});

module.exports = {
  BILLING_DEPT,
  BILLING_DASHBOARD,
  BILLING_CERTIFICATE,
  BILLING_PURCHASES,
  BILLING_LIMITS,
  BILLING_TABS,
  BILLING_DEFAULT_TAB,
  BILLING_TOOLBAR,
  BUCKET_KINDS,
  BUCKET_KIND_KEYS,
  BUCKET_COLUMNS,
  BUCKET_STATUSES,
  BUCKET_STATUS_KEYS,
  BUCKET_TABS,
  BUCKET_OVERVIEW,
  FOLLOWUP_STATUSES,
  VARIANCE_KINDS,
  SIDE_BALANCES,
  COVERAGE_FIELDS,
  BALANCE_GROUPS,
  SUMMARY_GROUPS,
  FOLLOWUP_STATUS_KEYS,
  BUCKET_FOLLOWUP,
  SERVICE_LINE_GROUPS,
  BUCKET_LIST_OPTIONS,
  HISTORY_CATEGORIES,
  HISTORY_TYPES,
  HISTORY_DEFAULT_TYPE,
  HISTORY_PERIODS,
  HISTORY_FACTS,
  BUCKET_HISTORY,
  ACCT_HISTORY_LEVELS,
  ACCT_HISTORY_TYPES,
  ACCT_HISTORY_TYPE_KEYS,
  ACCT_HISTORY_SYSTEM_USERS,
  ACCT_HISTORY_COLUMNS,
  ACCT_NOTE_STATUSES,
  ACCT_NOTE_EXCLUSIONS,
  ACCT_NOTE_LOOKUPS,
  ACCT_HISTORY_DETAIL,
  BILLING_FACILITY,
  INVOICE_MENU,
  CLAIM_STATES,
  CLAIM_EVENT_TYPES,
  CLAIM_EVENT_KEYS,
  CLAIM_EDIT,
  UB04,
  RARC,
  ACCT_HISTORY_ROW_ACTIONS,
  ACCT_HISTORY_WINDOW,
  ACCT_HISTORY,
  PRICING_METHODS,
  PRICING_EXTENSIONS,
  RATE_LEGEND,
  TX_TYPES,
  TX_OPTIONS,
  TX_TYPE_ICONS,
  TX_ACTIONS,
  TX_SECTIONS,
  TX_CHARGE_GROUPS,
  BUCKET_REIMBURSEMENT,
  TX_MENU_ITEMS,
  TX_ROW_MENU,
  TX_DETAIL_SECTIONS,
  TX_DETAIL_TONES,
  PAYMENT_METHODS,
  PAYMENT_ORIGINS,
  TX_SUMMARY_FIELDS,
  PAYMENT_AMOUNT_FIELDS,
  REMIT_GROUPS,
  CARC,
  PAYMENT_ACTIONS,
  REMIT_GROUP_ACTION,
  PAYMENT_ACTION_RESULTS,
  TX_LINE_COLUMNS,
  CONTRACTUAL_CALC,
  WRITE_OFF_BASIS,
  FIN_CLASS_FIELDS,
  FIN_CLASS_SOURCES,
  REIMBURSEMENT_GROUPS,
  WRITE_OFF_SOURCES,
  BILLING_TEXT,
  BILLING_CURRENCY,
};
