// Coding setting a student picks on a department page (?setting=OP|IP), like choosing the product /
// setting in an encoder before coding. It only filters the queue and decides its columns; how a chart
// is coded still follows the chart's own encounter type and billing type (config/encounter.js).
//   IP - inpatient hospital (facility) claim: ICD-10-CM, ICD-10-PCS, POA, MS-DRG
//   OP - everything else: outpatient and professional (physician) claims, IP pro-fee included
const { encounterProfile } = require('./encounter');

const CODING_SETTINGS = Object.freeze({ OP: 'OP', IP: 'IP' });
// Inpatient chart mode (answer key "Mode:"): assessment hides the grouper result until submit, so the
// DRG can't be reverse-engineered; practice (default) shows it live.
const CHART_MODES = Object.freeze(['practice', 'assessment']);
const CODING_SETTING_LIST = Object.freeze(Object.values(CODING_SETTINGS));

// Queue columns per setting, in order. `mrn`, `status` and `action` are the shared first / last cells.
const SETTING_INFO = Object.freeze({
  OP: {
    label: 'Outpatient / Professional',
    codeSets: ['E/M', 'CPT', 'HCPCS', 'ICD-10-CM'],
    empty: 'No outpatient / professional charts allocated yet',
    // Stat tiles on the department page, in order (values: myChart.service getMyQueue).
    tiles: [
      { key: 'assigned', label: 'Allocated', sub: 'assigned to you' },
      { key: 'worked', label: 'Worked', sub: 'in this allocation' },
      { key: 'avg', label: 'Avg Accuracy', sub: 'across worked' },
      { key: 'percent', label: 'Progress', sub: 'of allocated charts worked' },
    ],
    columns: [
      { key: 'mrn', label: 'MRN · Chart' },
      { key: 'provider', label: 'Provider' },
      { key: 'payer', label: 'Payer' },
      { key: 'priority', label: 'Priority' },
      { key: 'notes', label: 'Work notes' },
      { key: 'status', label: 'Status' },
      { key: 'action', label: 'Action' },
    ],
  },
  IP: {
    label: 'Inpatient (IPDRG)',
    codeSets: ['ICD-10-CM', 'ICD-10-PCS', 'POA', 'MS-DRG'],
    empty: 'No inpatient charts allocated yet',
    tiles: [
      { key: 'assigned', label: 'Allocated', sub: 'assigned to you' },
      { key: 'worked', label: 'Worked', sub: 'in this allocation' },
      { key: 'drgMatch', label: 'DRG match rate', sub: 'your MS-DRG = audited MS-DRG' },
      { key: 'cmi', label: 'CMI', sub: 'your case mix index · audited {cmiKey}' },
    ],
    columns: [
      { key: 'mrn', label: 'MRN · Chart' },
      { key: 'acct', label: 'Account' },
      { key: 'stay', label: 'Admit → Discharge' },
      { key: 'los', label: 'LOS' },
      { key: 'provider', label: 'Attending' },
      { key: 'payer', label: 'Payer' },
      { key: 'disposition', label: 'Disposition' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'action', label: 'Action' },
    ],
  },
});

// Queue sort orders (?sort=), ties by chart order. Dates sort as written on the chart.
const QUEUE_SORTS = Object.freeze([
  { key: 'position', label: 'Chart order', by: { position: 1 } },
  { key: 'priority', label: 'Priority', by: { 'encounter.priority': 1, position: 1 } },
  { key: 'patient', label: 'Patient name', by: { 'patient.name': 1, position: 1 } },
  { key: 'discharge', label: 'Discharge date', by: { 'encounter.discharge': 1, position: 1 } },
  { key: 'payer', label: 'Payer', by: { 'encounter.payer': 1, position: 1 } },
]);

// The setting a chart belongs to. deptElements: its department's code sets (legacy charts).
const settingOf = (chart, deptElements) => (encounterProfile(chart, deptElements).facilityIP ? CODING_SETTINGS.IP : CODING_SETTINGS.OP);

module.exports = { CODING_SETTINGS, CODING_SETTING_LIST, CHART_MODES, SETTING_INFO, QUEUE_SORTS, settingOf };
