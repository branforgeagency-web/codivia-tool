// Admin "Bulk Upload": one file holding many patients' charts → one chart per patient, all in one department.
// How a file is split and read: utils/splitCharts.js. Add wording of other layouts here.
const BULK_UPLOAD = Object.freeze({
  chartsPerFile: 500,
  chartsPerRequest: 25, // the page saves in batches of `batch`, so no request runs for minutes
  batch: 10,

  // First line of a patient's chart, tried in this order; the first one found at least twice is used.
  // `numbered`: the numbers must go up ("Chart 1", "Chart 2" …), so a stray "Case 3" does not split a chart.
  starts: [
    { re: /^={3,}\s*(?:CHART SETUP|SETUP)\s*={3,}$/i }, // the site's own chart format (config/chartImport.js)
    { re: /^={3,}\s*(?:CHART|MEDICAL RECORD|RECORD)\s*={3,}$/i },
    { re: /^patient (?:demographics|registration|information|face ?sheet)\b.{0,40}$/i },
    { re: /^(?:face ?sheet|registration face ?sheet|demographics)$/i },
    { re: /^(?:chart|case|patient|record)\s*(?:#|no\.?|number)?\s*[:#-]?\s*(\d{1,4})\s*(?:$|[:.–—|-]\s*.*$)/i, numbered: true },
  ],
  // The patient's own ID. Two charts next to each other with the same ID are one patient.
  idPattern: /\b(?:Patient|Chart|Case|Record)\s+ID(?:\s*\/\s*MRN)?\s*[:#]?\s*([A-Z0-9-]*\d[A-Z0-9-]*)/i,
  // A page header may stand above the start line; then the chart starts at the top of that page.
  pageHeaderLines: 10,

  // Face sheet labels ("Label value  Label value" lines, no colon needed) → where the value goes. '' = read past it.
  faceSheet: {
    'Patient ID / MRN': 'ids', 'Patient ID': '', 'Patient Name': 'name', Patient: 'name',
    'MRN / Acct': 'mrnAcct', MRN: 'mrn', Acct: 'encounter.acct',
    'DOB / Age / Sex': 'dobAgeSex', 'Age / Sex': 'ageSex', DOB: 'details.dob', Age: 'age', Sex: 'sex',
    Address: 'details.address', 'Contact phone': 'details.contactPhone', Phone: 'details.phone', Email: 'details.email',
    'Race / Ethnicity': 'raceEthnicity', Race: 'details.race', Ethnicity: 'details.ethnicity', Language: 'details.language',
    'Marital status': 'details.maritalStatus', Employer: 'details.employer', Occupation: 'details.occupation',
    'Emerg. contact': 'details.emergencyContact', 'Emergency contact': 'details.emergencyContact',
    'Primary payer': 'encounter.payer', 'Plan / Group': 'encounter.plan', 'Member ID': 'encounter.member',
    Subscriber: '', Eligibility: '', Secondary: '', PCP: 'details.pcp', 'Work related / MVA': '', 'Arrival mode': '', Disposition: 'encounter.disposition',
  },
  faceSheetMin: 3, // labels needed before it counts as a face sheet

  // Read from the notes when the chart has a face sheet (or the field is still empty).
  // In this order: a plain "Impression" may be a radiologist's, so the visit's own diagnosis comes first.
  impressions: [
    /^(?:(?:ed|final|clinical|discharge|primary|principal|admitting) (?:impression|diagnos[ie]s))\s*:?\s*(.*)$/i,
    /^(?:diagnos[ie]s|assessment(?: and plan)?)\s*:?\s*(.*)$/i,
    /^impression\s*:?\s*(.*)$/i,
  ],
  disposition: /^(?:ed )?disposition\s*:?\s*(.*)$/i,
  provider: /^(?:ED |Emergency )?(?:Provider|Physician|Progress|Clinic|Office)(?: Visit)? Note\s+([A-Z][A-Z' -]+, [A-Z][A-Z' .-]*, (?:MD|DO|PA|NP|PA-C|FNP|DPM|CNM))\b/,
  arrival: /^Arr(?:ival)?\s*:\s*(\d{1,2}\/\d{1,2}\/\d{2,4}(?: \d{3,4}| \d{1,2}:\d{2})?)/,
  allergy: /\ballerg(?:y|ies)\s*:\s*([^.]{1,200}?)\s*(?:\.|$)/i,
  noAllergy: /\bNK(?:DA|A)\b/,
  acuity: /\bESI\s*:?\s*([1-5])\b/,
  admitted: /\badmit(?:ted)?\b/i,
  // Encounter type, read from each chart. A stated class wins; else the headings: an inpatient record first (a stay
  // may include its emergency visit). An emergency visit is outpatient even when it ends in an admission.
  visit: {
    stated: /^(?:.*\s)?(?:encounter|patient|pt|visit)\s+(?:type|class|status)\s*:?\s*(inpatient|outpatient|observation|emergency|IP|OP|ED|ER)\b/i,
    statedIP: /^(?:inpatient|IP)$/i,
    IP: /^(?:inpatient\b.{0,60}|(?:hospital )?discharge summary\b.{0,60}|(?:hospital )?admission (?:h&p|history and physical|note)\b.{0,60}|(?:date of admission|admission date|admit date)\s*:?\s*\d.*)$/i,
    OP: /^(?:emergency (?:department|room|medicine)(?: (?:record|chart|note|visit|report))?|(?:ED|ER|emergency|office|clinic|outpatient|urgent care|telehealth|observation|same day surgery) (?:provider |physician |progress |visit )?(?:note|visit|record|report)\b.{0,60}|outpatient (?:department|clinic|surgery)|urgent care|(?:date of visit|visit date)\s*:?\s*\d.*)$/i,
  },
  facility: /\b(?:hospital|medical cent(?:er|re)|clinic|health)\b/i,

  text: {
    same: 'Already uploaded to this department',
    failed: 'This chart could not be saved. Try again.',
    single: 'Only one chart was found in this file. If it holds more patients, the start of each one was not recognised.',
  },
  warnings: {
    title: 'No diagnosis found for the title',
    name: 'No patient name found',
    age: 'No age found: enter it',
    sex: 'No sex found: choose it',
    visit: 'No encounter type found: choose it',
    mixed: 'More than one patient ID in this chart: check where it was split',
    short: 'Very little text',
    invalid: 'Some details could not be used: ',
  },
  shortText: 200,
});

module.exports = { BULK_UPLOAD };
