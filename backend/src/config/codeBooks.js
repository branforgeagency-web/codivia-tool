// Code Search "Browse CPT" / "Browse HCPCS II": how the code list is grouped. The codes themselves are
// the Code Search database (already in the browser); a code goes to the first group whose range
// (`from`..`to`, same-length codes) or `pattern` matches. Codes no group takes are listed under
// `otherLabel`, so nothing is hidden. Groups with many codes are split into blocks of 100 on screen.
// Labels are plain range names (the official CPT section / guideline text belongs to the AMA).
const range = (label, from, to, kids) => ({ label, from, to, ...(kids ? { kids } : {}) });

const CODE_BOOKS = Object.freeze({
  cpt: {
    sys: 2,
    title: 'CPT Codes by Range',
    notice: 'CPT® is a registered trademark of the American Medical Association. Codes are grouped by range only.',
    otherLabel: 'Other CPT codes',
    groups: [
      range('Evaluation and Management', '99202', '99499'),
      range('Anesthesia', '00100', '01999'),
      range('Surgery', '10004', '69990', [
        range('Integumentary System', '10004', '19499'),
        range('Musculoskeletal System', '20100', '29999'),
        range('Respiratory System', '30000', '32999'),
        range('Cardiovascular, Hemic and Lymphatic Systems', '33016', '38999'),
        range('Mediastinum and Diaphragm', '39000', '39599'),
        range('Digestive System', '40490', '49999'),
        range('Urinary System', '50010', '53899'),
        range('Male Genital System', '54000', '55899'),
        range('Reproductive System and Intersex', '55920', '55980'),
        range('Female Genital System', '56405', '58999'),
        range('Maternity Care and Delivery', '59000', '59899'),
        range('Endocrine System', '60000', '60699'),
        range('Nervous System', '61000', '64999'),
        range('Eye and Ocular Adnexa', '65091', '68899'),
        range('Auditory System', '69000', '69979'),
        range('Operating Microscope', '69990', '69990'),
      ]),
      range('Radiology', '70010', '79999', [
        range('Diagnostic Radiology (Imaging)', '70010', '76499'),
        range('Diagnostic Ultrasound', '76506', '76999'),
        range('Radiologic Guidance, Breast and Bone Imaging', '77001', '77092'),
        range('Radiation Oncology', '77261', '77799'),
        range('Nuclear Medicine', '78012', '79999'),
      ]),
      range('Pathology and Laboratory', '80047', '89398'),
      range('Medicine', '90281', '99199'),
      range('Home Health and Other Medicine Services', '99500', '99607'),
      { label: 'Vaccine Administration (####A)', pattern: '^\\d{4}A$' },
      { label: 'Multianalyte Assays with Algorithms (####M)', pattern: '^\\d{4}M$' },
      { label: 'Proprietary Laboratory Analyses (####U)', pattern: '^\\d{4}U$' },
      { label: 'Category II — Performance Measures (####F)', pattern: '^\\d{4}F$' },
      { label: 'Category III — Emerging Technology (####T)', pattern: '^\\d{4}T$' },
    ],
  },
  hcpcs: {
    sys: 3,
    title: 'HCPCS Level II Codes by Letter',
    notice: '',
    otherLabel: 'Other HCPCS codes',
    groups: [
      ['A', 'Transportation, Medical and Surgical Supplies, Miscellaneous and Experimental'],
      ['B', 'Enteral and Parenteral Therapy'],
      ['C', 'Outpatient PPS (Temporary Hospital Codes)'],
      ['D', 'Dental Procedures'],
      ['E', 'Durable Medical Equipment'],
      ['G', 'Procedures / Professional Services (Temporary)'],
      ['H', 'Behavioral Health and Substance Abuse Treatment'],
      ['J', 'Drugs Administered Other Than Oral Method, Chemotherapy'],
      ['K', 'Temporary Codes (DME MACs)'],
      ['L', 'Orthotic and Prosthetic Procedures and Devices'],
      ['M', 'Medical Services and Quality Measures'],
      ['P', 'Pathology and Laboratory Services'],
      ['Q', 'Temporary Codes (Miscellaneous)'],
      ['R', 'Diagnostic Radiology Services'],
      ['S', 'Temporary National Codes (Non-Medicare)'],
      ['T', 'National Codes for State Medicaid Agencies'],
      ['U', 'Coronavirus Diagnostic Panel Tests'],
      ['V', 'Vision, Hearing and Speech-Language Services'],
    ].map(([letter, label]) => ({ label, code: letter, pattern: `^${letter}` })),
  },
});

const CODE_BOOK_TEXT = Object.freeze({
  contents: 'Table of Contents',
  codes: '{n} codes',
  block: 'Codes {from}–{to}',
  findPlaceholder: 'Go to a code — e.g. {example}',
  examples: { cpt: '45378', hcpcs: 'J1885' },
  notFound: 'No such code in this code set.',
  addOn: '+ Add-on code',
  addOnHint: 'Reported only with its primary procedure; never alone, no modifier 51.',
  go: 'Go',
  useCode: 'Use code',
  loading: 'Loading the code database…',
  splitOver: 150,
});

module.exports = { CODE_BOOKS, CODE_BOOK_TEXT };
