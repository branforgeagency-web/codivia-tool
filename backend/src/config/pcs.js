// ICD-10-PCS builder data (CMS "ICD-10-PCS Code Tables and Index", public). Versions follow the
// discharge date (fiscal year from 1 October). Data files: src/data/pcs/<version>.json.gz, built by
// scripts/buildPcsTables.js from `source`; book-<version>.json.gz (index, keys, definitions,
// guidelines) by scripts/buildPcsBook.js.
const PCS_VERSIONS = Object.freeze([
  {
    version: '2027',
    from: '2026-10-01',
    to: '2027-09-30',
    source: 'https://www.cms.gov/files/zip/2027-icd-10-pcs-code-tables-index.zip',
  },
]);

// Workspace wording for the guided builder (step 4).
const PCS_BUILDER_TEXT = Object.freeze({
  title: 'ICD-10-PCS builder',
  hint: 'Build the code one character at a time from the PCS tables: only values valid with the characters already chosen are shown.',
  pick: 'Choose the {axis}',
  done: 'Valid ICD-10-PCS code',
  add: 'Add this procedure',
  unavailable: 'ICD-10-PCS tables are not installed. Type the code in the box above.',
});

// Code Search: browsable PCS book + stand-alone builder (Browse / Build ICD-10-PCS Code).
const PCS_BOOK_TEXT = Object.freeze({
  title: 'ICD-10-PCS Book {version} Edition',
  contents: 'Table of Contents',
  sections: 'Sections',
  tables: '{n} tables',
  row: 'Row {n}',
  build: 'Build a code from this table',
  buildTitle: 'Build ICD-10-PCS Code',
  buildHint: 'Pick one value per character. Only values valid with the characters already chosen are offered.',
  restart: 'Start over',
  back: 'Back one character',
  filter: 'Filter…',
  noMatch: 'No value matches the filter.',
  invalid: 'That combination is not in the PCS tables.',
  done: 'Valid ICD-10-PCS code',
  openTable: 'Open its table in the book',
  useCode: 'Use code',
  loading: 'Loading…',
  unavailable: 'ICD-10-PCS tables are not installed on the server.',
  backTo: '← Back to {tool}',
  up: '← Back',
  backChar: '← Back one character',
  clear: 'Clear',
  guidesFor: 'Guidelines for {op}',
  guidesHint: 'Official guidelines that apply to this table',
  // book parts beside the tables (utils/pcsReference.js, data/pcs/book-<version>.json.gz)
  ref: {
    source: 'From the CMS ICD-10-PCS {version} files.',
    filter: 'Filter…',
    count: '{n} entries',
    shown: 'Showing {n} of {total} — type to narrow the list',
    none: 'Nothing matches.',
    unavailable: 'The ICD-10-PCS index, keys and guidelines are not installed on the server (npm run build:pcsbook).',
    index: {
      title: 'ICD-10-PCS Alphabetic Index',
      hint: 'Look up the procedure by its root operation or common term (e.g. Cholecystectomy), the body part or the device. The index points to a table; the code is finished from the table (guidelines A6, A7).',
      search: 'Search the index — e.g. cholecystectomy, femur, stent',
      see: 'see',
      use: 'use',
      results: '{n} index entries for “{q}”',
      more: '{n} more — type more of the word',
      noResults: 'Nothing in the index for “{q}”.',
      table: 'Open table {code}',
      code: 'Open code {code}',
      key: 'Look up in the keys',
    },
    guidelines: {
      title: 'ICD-10-PCS Official Guidelines for Coding and Reporting {version}',
      hint: 'Adherence to these guidelines is required under HIPAA. Codes in the text open in the builder.',
      search: 'Search the guidelines — e.g. biopsy, bilateral, B3.1b',
      contents: 'Contents',
      table: 'A sample table is printed here in the guidelines; open the ICD-10-PCS Tables to see the full table.',
      source: 'From the CMS ICD-10-PCS Official Guidelines for Coding and Reporting {version}.',
    },
    definitions: {
      title: 'ICD-10-PCS Definitions',
      hint: 'What each value means in each section. The full root operation definition decides the 3rd character (guideline B3.1a).',
      section: 'Section',
      def: 'Definition',
      exp: 'Explanation',
      inc: 'Includes',
    },
    keys: {
      bodyPart: {
        title: 'Body Part Key',
        hint: 'An anatomical term from the record → the ICD-10-PCS body part value to use (4th character, guidelines B4).',
        term: 'Anatomical term',
        use: 'Use body part value',
      },
      device: {
        title: 'Device Key',
        hint: 'A device or brand name from the record → the ICD-10-PCS device value (6th character; coded only if it stays after the procedure, B6.1a).',
        term: 'Device term',
        use: 'Use device value',
      },
      substance: {
        title: 'Substance Key',
        hint: 'A drug or substance name → the ICD-10-PCS substance value (Administration section, 6th character).',
        term: 'Substance term',
        use: 'Use substance value',
      },
      sections: 'Sections',
    },
    aggregation: {
      title: 'Device Aggregation Table',
      hint: 'A specific device value → the general device value to use in tables that do not list the specific one.',
      cols: { device: 'Specific device', op: 'In root operation', sys: 'In body system', parent: 'Use general device (6th character)' },
    },
    groups: [], // filled below from PCS_GUIDE_GROUPS
  },
});

// Official Guidelines grouped like the book; `sections` = table sections the group applies to.
const PCS_GUIDE_GROUPS = Object.freeze([
  { prefix: 'A', title: 'A. Conventions' },
  {
    prefix: 'B',
    title: 'B. Medical and Surgical Section Guidelines (section 0)',
    sections: ['0'],
    subs: [
      { prefix: 'B2', title: 'B2. Body System' },
      { prefix: 'B3', title: 'B3. Root Operation' },
      { prefix: 'B4', title: 'B4. Body Part' },
      { prefix: 'B5', title: 'B5. Approach' },
      { prefix: 'B6', title: 'B6. Device' },
    ],
  },
  { prefix: 'C', title: 'C. Obstetrics Section Guidelines (section 1)', sections: ['1'] },
  { prefix: 'D', title: 'D. Radiation Therapy Section Guidelines (section D)', sections: ['D'] },
  { prefix: 'E', title: 'E. New Technology Section Guidelines (section X)', sections: ['X'] },
  { prefix: 'F', title: 'F. Selection of Principal Procedure' },
]);
PCS_BOOK_TEXT.ref.groups.push(...PCS_GUIDE_GROUPS);

module.exports = { PCS_VERSIONS, PCS_BUILDER_TEXT, PCS_BOOK_TEXT, PCS_GUIDE_GROUPS };
