// Coding setting a student picks on a department page (?setting=OP|IP), like choosing the product /
// setting in an encoder before coding. It only filters the queue and decides its columns; how a chart
// is coded still follows the chart's own encounter type and billing type (config/encounter.js).
//   IP - inpatient hospital (facility) claim: ICD-10-CM, ICD-10-PCS, POA, MS-DRG
//   OP - everything else: outpatient and professional (physician) claims, IP pro-fee included
const { encounterProfile } = require('./encounter');

const CODING_SETTINGS = Object.freeze({ OP: 'OP', IP: 'IP' });
const CODING_SETTING_LIST = Object.freeze(Object.values(CODING_SETTINGS));

// Queue columns per setting, in order. `mrn`, `status` and `action` are the shared first / last cells.
const SETTING_INFO = Object.freeze({
  OP: {
    label: 'Outpatient / Professional',
    codeSets: ['E/M', 'CPT', 'HCPCS', 'ICD-10-CM'],
    empty: 'No outpatient / professional charts allocated yet',
    columns: [
      { key: 'mrn', label: 'MRN · Chart' },
      { key: 'provider', label: 'Provider' },
      { key: 'payer', label: 'Payer' },
      { key: 'notes', label: 'Work notes' },
      { key: 'status', label: 'Status' },
      { key: 'action', label: 'Action' },
    ],
  },
  IP: {
    label: 'Inpatient (IPDRG)',
    codeSets: ['ICD-10-CM', 'ICD-10-PCS', 'POA', 'MS-DRG'],
    empty: 'No inpatient charts allocated yet',
    columns: [
      { key: 'mrn', label: 'MRN · Chart' },
      { key: 'stay', label: 'Admit → Discharge' },
      { key: 'los', label: 'LOS' },
      { key: 'provider', label: 'Attending' },
      { key: 'payer', label: 'Payer' },
      { key: 'disposition', label: 'Disposition' },
      { key: 'status', label: 'Status' },
      { key: 'action', label: 'Action' },
    ],
  },
});

// The setting a chart belongs to. deptElements: its department's code sets (legacy charts).
const settingOf = (chart, deptElements) => (encounterProfile(chart, deptElements).facilityIP ? CODING_SETTINGS.IP : CODING_SETTINGS.OP);

module.exports = { CODING_SETTINGS, CODING_SETTING_LIST, SETTING_INFO, settingOf };
