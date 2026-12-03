// CODIVIA Grouper: MS-DRG versions (CMS public definitions). The version follows the discharge date;
// each federal fiscal year starts 1 October. Data files: src/data/msdrg/<version>.json.gz, built by
// scripts/buildMsDrg.js from the `sources` below.
const MSDRG_VERSIONS = Object.freeze([
  {
    version: 'v44',
    fy: 2027,
    from: '2026-10-01',
    to: '2027-09-30',
    sources: {
      definitions: 'https://www.cms.gov/files/zip/fy2027-fr-icd10-ms-drg-definitions-manual-files-v44.zip',
      table5: 'https://www.cms.gov/files/zip/fy2027-ipps-fr-table-5.zip',
    },
  },
]);

const MSDRG_RULES = Object.freeze({
  expiredDisposition: '20', // UB-04 status "Expired": alive-only CC/MCC codes count as non-CC
  hacPoa: ['N', 'U'], // a HAC-listed secondary diagnosis with these POA values does not count as a CC/MCC
  // Post-acute transfer dispositions (SNF, home health, rehab, LTCH, psych …) for the transfer warning.
  postAcuteDispositions: ['03', '05', '06', '62', '63', '64', '65'],
  longStayFactor: 2, // warn when LOS is more than this times the GMLOS
  mvProcedure: '5A1955Z', // mechanical ventilation >96 consecutive hours
  maxWhatIf: 12,
  // Pre-MDC surgical classes the CODIVIA Grouper assigns (transplants); the others need extra logic.
  preMdcClasses: ['001-002', '005-006', '007', '008', '010', '019'],
});

const SEVERITY_LABELS = Object.freeze({ 2: 'MCC', 1: 'CC', 0: 'non-CC' });

// Wording shown in the workspace (Group & Validate step, Working DRG card).
const MSDRG_TEXT = Object.freeze({
  name: 'CODIVIA Grouper',
  disclaimer: 'Educational grouper built from the public CMS MS-DRG definitions. Not a certified grouper.',
  hiddenNote: 'Assessment chart: the grouper result is shown after you submit.',
  unavailable: 'Grouper data is not installed for this discharge date. Choose the MS-DRG from the list.',
  needPdx: 'Add the principal diagnosis to group the claim.',
  impact: 'DRG impact: what each CC / MCC is worth',
  whatIf: 'What-if principal diagnosis',
});

module.exports = { MSDRG_VERSIONS, MSDRG_RULES, SEVERITY_LABELS, MSDRG_TEXT };
