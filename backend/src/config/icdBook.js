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
      { mode: 'pcsbook', label: 'Browse ICD-10-PCS Book', hint: 'Section → body system → operation table', default: true },
      { mode: 'pcsbuild', label: 'Build ICD-10-PCS Code', hint: 'One character at a time, from the tables' },
      { mode: 'pcs', label: 'Search ICD-10-PCS Code', hint: '7-character procedure codes' },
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

module.exports = { ICD_BOOK_VERSIONS, CODE_SEARCH_NAV, ICD_BOOK_TEXT };
