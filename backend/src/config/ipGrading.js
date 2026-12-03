// Inpatient (IPDRG) scoring: weighted like a hospital DRG validation audit instead of one point per
// check. Parts the chart's answer key does not cover (no DRG row, no POA, no query decision …) are left
// out and the score is taken over the remaining weight.
//   partial: points when the MS-DRG is in the right family but at another severity level
const IP_RUBRIC = Object.freeze([
  { key: 'drg', label: 'MS-DRG', weight: 25, partial: 10 },
  { key: 'pdx', label: 'Principal diagnosis', weight: 20 },
  { key: 'ccmcc', label: 'CC / MCC capture', weight: 15 },
  { key: 'sdx', label: 'Other secondary diagnoses', weight: 10 },
  { key: 'poa', label: 'POA indicators', weight: 10 },
  { key: 'pcs', label: 'ICD-10-PCS procedures', weight: 10 },
  { key: 'abs', label: 'Abstract (admit type, point of origin, disposition)', weight: 5 },
  { key: 'query', label: 'Physician query decision', weight: 5 },
]);

// Wording of the query check (answer key "Query Expected: yes | no").
const IP_QUERY_TEXT = Object.freeze({
  expected: 'A physician query was expected on this chart',
  notExpected: 'No physician query was needed on this chart',
  why: 'Query when the documentation is conflicting, incomplete or ambiguous about a diagnosis that affects coding; do not query when the record already supports the code.',
});

module.exports = { IP_RUBRIC, IP_QUERY_TEXT };
