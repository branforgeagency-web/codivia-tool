// Coding steps and how each one is completed before the next one opens in the workspace. Sent with
// the chart (getMyChart → chart.codingSteps). Submitting is never blocked by these (see the "Submit is
// always enabled" rule).
//   Outpatient / professional: E/M → CPT → HCPCS → ICD-10-CM → Modifiers & Dx link
//   Inpatient facility (IPDRG): Abstract → Principal Dx → Secondary Dx + POA → ICD-10-PCS → Group & Validate
// done: 'codes' = at least one code; 'codesOrNone' = codes, or the student confirms there are none
// (draft.noneSteps); 'fields' = every abstract field in `fields` is chosen (draft.abs); 'last' = the
// final step. poa: true = every diagnosis in the step also needs a POA indicator.
const CODING_STEP_RULES = Object.freeze({
  steps: {
    em: { done: 'codesOrNone', none: 'No E/M service at this visit' },
    cpt: { done: 'codesOrNone', none: 'No other CPT procedures or services at this visit' },
    hcpcs: { done: 'codesOrNone', none: 'No HCPCS Level II codes at this visit' },
    dx: { done: 'codes', need: 'Add at least one ICD-10-CM diagnosis to continue.' },
    mods: { done: 'last' },
    // Inpatient facility (UB-04 abstract fields, principal / secondary diagnoses, PCS, MS-DRG).
    abs: {
      label: 'Abstract',
      done: 'fields',
      fields: ['admitType', 'admitSrc', 'disp'],
      need: 'Choose the admission type, point of origin and discharge disposition to continue.',
    },
    pdx: {
      label: 'Principal Dx',
      done: 'codes',
      poa: true,
      need: 'Add the principal diagnosis — the condition established after study to be chiefly responsible for the admission.',
    },
    sdx: { label: 'Secondary Dx + POA', done: 'codesOrNone', poa: true, none: 'No secondary diagnoses for this admission' },
    pcs: { label: 'ICD-10-PCS', done: 'codesOrNone', none: 'No ICD-10-PCS procedures this admission' },
    drg: { label: 'Group & Validate', done: 'last' },
  },
  labels: {
    locked: 'Finish step {n} ({label}) first.',
    needCodes: 'Add a code, or tick “{none}”, to continue.',
    needPoa: 'Choose a POA indicator for every diagnosis to continue.',
    next: 'Continue to {label}',
    finish: 'Go to Wrap-Up',
    noneChosen: 'None at this visit',
  },
});

const CODING_STEP_KEYS = Object.freeze(Object.keys(CODING_STEP_RULES.steps));

module.exports = { CODING_STEP_RULES, CODING_STEP_KEYS };
