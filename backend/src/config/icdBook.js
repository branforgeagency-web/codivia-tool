// Code Search navigation + the browsable ICD-10-CM book (CMS Tabular List, public). Data files:
// src/data/icdcm/<version>.json.gz, built by scripts/buildIcdBook.js from `source`.
const ICD_BOOK_VERSIONS = Object.freeze([
  {
    version: '2027',
    from: '2026-10-01',
    to: '2027-09-30',
    source: 'https://www.cms.gov/files/zip/2027-code-tables-tabular-index.zip',
  },
]);

// Code Search menu: one code set at a time, its tools in this order. `mode` = the screen in
// FindACode.jsx; the first tool with `default` opens when the code set is picked.
const CODE_SEARCH_NAV = Object.freeze([
  {
    key: 'icd',
    label: 'ICD-10-CM',
    hint: 'Diagnoses',
    tools: [
      { mode: 'book', label: 'Browse ICD-10-CM Book', hint: 'Chapters → sections → codes', default: true },
      { mode: 'icdbuild', label: 'Build ICD-10-CM Code', hint: 'Chapter → section → category → each character' },
      { mode: 'tabular', label: 'Search ICD-10-CM Code', hint: 'Find a code, verify its notes' },
      { mode: 'index', label: 'Index to Diseases and Injuries', hint: 'Main term → sub-terms → code' },
      { mode: 'eindex', label: 'Index to External Causes', hint: 'How the injury happened' },
      { mode: 'neo', label: 'Table of Neoplasms', hint: 'Site × behavior' },
      { mode: 'drug', label: 'Table of Drugs and Chemicals', hint: 'Substance × intent' },
    ],
  },
  {
    key: 'pcs',
    label: 'ICD-10-PCS',
    hint: 'Inpatient procedures',
    tools: [
      // book order: guidelines → index → tables → appendices (definitions, keys, aggregation)
      { mode: 'pcsguide', label: 'ICD-10-PCS Guidelines', hint: 'Official Guidelines for Coding and Reporting' },
      { mode: 'pcsindex', label: 'Alphabetic Index', hint: 'Procedure term → table', default: true },
      { mode: 'pcsbook', label: 'ICD-10-PCS Tables', hint: 'Section → body system → operation table' },
      { mode: 'pcsbuild', label: 'Build ICD-10-PCS Code', hint: 'One character at a time, from the tables' },
      { mode: 'pcs', label: 'Search ICD-10-PCS Code', hint: '7-character procedure codes' },
      { mode: 'pcsdefs', label: 'Definitions', hint: 'Root operations, approaches, devices … per section' },
      { mode: 'pcsbody', label: 'Body Part Key', hint: 'Anatomical term → body part value' },
      { mode: 'pcsdevice', label: 'Device Key', hint: 'Device or brand name → device value' },
      { mode: 'pcssubst', label: 'Substance Key', hint: 'Drug name → substance value' },
      { mode: 'pcsagg', label: 'Device Aggregation Table', hint: 'Specific device → general device value' },
    ],
  },
  {
    key: 'cpt',
    label: 'CPT',
    hint: 'Procedures & services',
    tools: [
      { mode: 'cptbook', label: 'Browse CPT', hint: 'Sections → ranges → codes', default: true },
      { mode: 'cpt', label: 'Search CPT', hint: 'Find a procedure or service' },
    ],
  },
  {
    key: 'hcpcs',
    label: 'HCPCS Level II',
    hint: 'Supplies, drugs, DME',
    tools: [
      { mode: 'hcpcsbook', label: 'Browse HCPCS II', hint: 'Letter sections → codes', default: true },
      { mode: 'hcpcs', label: 'Search HCPCS II', hint: 'Find a supply, drug or service' },
    ],
  },
]);

const ICD_BOOK_TEXT = Object.freeze({
  title: 'ICD-10-CM Book {version} Edition',
  subtitle: 'ICD-10-CM Tabular List of Diseases and Injuries',
  contents: 'Table of Contents',
  chapters: 'Chapters',
  chapter: 'Chapter {n}',
  showChildren: 'Show child codes',
  hideChildren: 'Hide child codes',
  showDetails: 'Show code details',
  hideDetails: 'Hide code details',
  billable: 'Billable',
  needs7: 'Needs 7th character',
  header: 'Header — choose a code below',
  sevenTitle: '7th character',
  go: 'Go',
  loading: 'Loading…',
  findPlaceholder: 'Go to a code — e.g. S72.001',
  notFound: 'No such code in the ICD-10-CM book.',
  unavailable: 'The ICD-10-CM book is not installed on the server.',
  useCode: 'Use code',
  home: 'All code sets',
  homeTitle: 'Choose a code set',
  homeHint: 'Pick the code set you are working in. Its book, builder and search open on their own page.',
  build: {
    title: 'Build ICD-10-CM Code',
    hint: 'Work down the Tabular List one step at a time. Read the notes at each level before you go on.',
    steps: {
      chapter: 'Choose the chapter',
      section: 'Choose the section',
      category: 'Choose the category (first 3 characters)',
      code: 'Choose the next character',
      seventh: 'Choose the 7th character',
    },
    done: 'Complete, billable ICD-10-CM code',
    restart: 'Start over',
    back: 'Back one step',
    openInBook: 'Open in the book',
    filter: 'Filter…',
    noMatch: 'Nothing matches the filter.',
    invalid: 'That code is not in the ICD-10-CM book.',
    start: 'Start from a code (optional) — e.g. S72',
    more: 'more characters',
    placeholder: 'X is a placeholder so the 7th character stays in the 7th position.',
    // in-depth builder (2026-12-24)
    charStep: 'Character {pos} · {axis}',
    categoryStep: 'Characters 1-3 · Category',
    structure: 'Code structure',
    structureCols: { pos: 'Position', ch: 'Character', axis: 'Decides', meaning: 'Meaning' },
    report: 'Code report',
    facts: {
      billable: 'Billable / valid for claims',
      length: '{n} characters',
      severity: 'As a secondary diagnosis',
      hac: 'Hospital-acquired condition category {n} (when not present on admission)',
      principal: 'As principal diagnosis',
      mdc: 'MDC {mdc} · {title}',
      drgs: 'Groups to MS-DRG {drgs}',
      noMdc: 'Not in the MS-DRG principal diagnosis list',
      edits: 'Medicare Code Editor',
      noEdits: 'No Medicare Code Editor flags for this code.',
      mdcNames: { '15': 'Newborns and Other Neonates with Conditions Originating in the Perinatal Period', '20': 'Alcohol/Drug Use and Alcohol/Drug Induced Organic Mental Disorders' },
      source: 'From the CMS MS-DRG {version} definitions and Medicare Code Editor lists (educational).',
    },
    notesAll: 'Every note that applies to this code',
    notesHint: 'Notes higher up in the book (chapter, section, category) apply to every code under them.',
    notesFrom: 'from {code}',
    alternatives: 'Other choices at the last step',
    alternativesHint: 'Compare before you report — pick another if the record says so.',
    placeholderAxis: 'Placeholder',
    categoryAxis: 'Category',
  },
  // What each kind of note means, shown in the code report.
  noteMeaning: {
    inc: 'Conditions this code (and the codes under it) covers.',
    it: 'Other wording that is coded here.',
    ex1: 'NOT coded here. Never report this code together with these codes.',
    ex2: 'Not part of this condition. Both codes may be reported if the patient has both.',
    cf: 'Code the underlying condition first; this code comes after it.',
    uac: 'Add another code to give the full picture.',
    ca: 'Another code may be needed as well; sequencing depends on the case.',
    nt: 'Instruction for this part of the book.',
  },
  // Medicare Code Editor list → flag shown on the built code (lists in data/msdrg/mce-<v>.json.gz).
  //   tone: err | warn | info
  codeFlags: {
    manifestation: { tone: 'err', label: 'Manifestation code', msg: 'Never the principal diagnosis. Code the underlying disease first.' },
    unacceptable: { tone: 'err', label: 'Unacceptable principal diagnosis', msg: 'Describes a circumstance or cause, not a current illness or injury.' },
    requiresSecondary: { tone: 'warn', label: 'Requires a secondary diagnosis', msg: 'Accepted as principal only with a secondary diagnosis.' },
    questionable: { tone: 'warn', label: 'Questionable admission', msg: 'Usually not enough reason on its own for an inpatient admission.' },
    newborn: { tone: 'info', label: 'Newborn diagnosis', msg: 'For age 0 only.' },
    pediatric: { tone: 'info', label: 'Pediatric diagnosis', msg: 'For age 0-17.' },
    maternity: { tone: 'info', label: 'Maternity diagnosis', msg: 'For age 9-64.' },
    adult: { tone: 'info', label: 'Adult diagnosis', msg: 'For age 15-124.' },
    unspecified: { tone: 'warn', label: 'Unspecified laterality', msg: 'Inpatient records should state right, left or bilateral; code the specific side.' },
    wrongProcedure: { tone: 'warn', label: 'Wrong procedure performed', msg: 'Reports a wrong procedure; the claim is reviewed.' },
  },
  notes: {
    inc: 'Includes',
    it: 'Inclusion terms',
    ex1: 'Excludes1',
    ex2: 'Excludes2',
    cf: 'Code first',
    uac: 'Use additional code',
    ca: 'Code also',
    nt: 'Note',
  },
});

// What a character of an ICD-10-CM code decides, found from the words that differ between the
// choices at a step (first match wins). `words` are matched as whole words in those differences.
const ICD_BUILD_AXES = Object.freeze([
  { label: 'Episode of care', words: ['initial encounter', 'subsequent encounter', 'sequela'] },
  { label: 'Fracture healing', words: ['routine healing', 'delayed healing', 'nonunion', 'malunion'] },
  { label: 'Laterality', words: ['right', 'left', 'bilateral'] },
  { label: 'Displacement', words: ['displaced', 'nondisplaced'] },
  { label: 'Open or closed', words: ['open', 'closed'] },
  { label: 'Trimester', words: ['first trimester', 'second trimester', 'third trimester', 'trimester'] },
  { label: 'Stage', words: ['stage'] },
  { label: 'With or without complication', words: ['with', 'without'] },
  { label: 'Severity', words: ['mild', 'moderate', 'severe'] },
  { label: 'Acuity', words: ['acute', 'chronic', 'subacute', 'recurrent'] },
  { label: 'Type', words: ['type'] },
  { label: 'Intent', words: ['accidental', 'intentional self-harm', 'assault', 'undetermined', 'adverse effect', 'underdosing'] },
  { label: 'Anatomic site', words: ['of', 'region', 'part', 'site', 'joint', 'bone', 'finger', 'toe', 'hip', 'knee', 'arm', 'leg', 'hand', 'foot', 'eye', 'ear', 'lobe', 'artery', 'vein'] },
]);
const ICD_BUILD_AXIS_DEFAULT = 'Detail';

module.exports = { ICD_BOOK_VERSIONS, CODE_SEARCH_NAV, ICD_BOOK_TEXT, ICD_BUILD_AXES, ICD_BUILD_AXIS_DEFAULT };
