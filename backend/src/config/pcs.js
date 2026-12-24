// ICD-10-PCS builder data (CMS "ICD-10-PCS Code Tables and Index", public). Versions follow the
// discharge date (fiscal year from 1 October). Data files: src/data/pcs/<version>.json.gz, built by
// scripts/buildPcsTables.js from `source`.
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
});

module.exports = { PCS_VERSIONS, PCS_BUILDER_TEXT, PCS_BOOK_TEXT };
