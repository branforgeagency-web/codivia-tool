// Medicare Code Editor (CMS "Definitions of Medicare Code Edits"): which edits the workspace runs and
// their wording. Lists: src/data/msdrg/mce-<version>.json.gz (scripts/buildMce.js). The CMS sex-conflict
// edit is not here: CMS deactivated it on 10/01/2024. Invalid codes, external-cause principal
// diagnosis and duplicates are already checked by the workspace edits.
//   sev: err | warn   tab: the workspace step the edit opens (dx, pcs, abs)
const MCE_AGES = Object.freeze({
  newborn: { min: 0, max: 0, label: 'newborn (age 0)' },
  pediatric: { min: 0, max: 17, label: 'pediatric (age 0-17)' },
  maternity: { min: 9, max: 64, label: 'maternity (age 9-64)' },
  adult: { min: 15, max: 124, label: 'adult (age 15-124)' },
});

const MCE_EDITS = Object.freeze({
  age: { n: 4, sev: 'err', tab: 'dx', title: 'Age conflict', msg: '{code} is a {group} diagnosis; the patient is {age}.' },
  manifestation: { n: 6, sev: 'err', tab: 'dx', title: 'Manifestation code as principal diagnosis', msg: '{code} describes a manifestation of an underlying disease. Code the underlying condition first.' },
  questionable: { n: 8, sev: 'warn', tab: 'dx', title: 'Questionable admission', msg: '{code} is not usually enough reason for an acute inpatient admission. Check the principal diagnosis.' },
  obstetric: { n: 8, sev: 'warn', tab: 'dx', title: 'Questionable obstetric admission', msg: 'Delivery procedure {code} needs an outcome of delivery code (Z37.-).' },
  unacceptable: { n: 9, sev: 'err', tab: 'dx', title: 'Unacceptable principal diagnosis', msg: '{code} describes a circumstance or a cause, not a current illness or injury. It cannot be the principal diagnosis.' },
  requiresSecondary: { n: 9, sev: 'err', tab: 'dx', title: 'Requires secondary diagnosis', msg: '{code} is accepted as principal diagnosis only with a secondary diagnosis.' },
  nonCovered: { n: 11, sev: 'warn', tab: 'pcs', title: 'Non-covered procedure', msg: 'Medicare does not pay for {code}.' },
  limitedCoverage: { n: 17, sev: 'warn', tab: 'pcs', title: 'Limited coverage procedure', msg: 'Medicare limits coverage of {code} to approved centres and conditions.' },
  wrongProcedure: { n: 18, sev: 'warn', tab: 'dx', title: 'Wrong procedure performed', msg: '{code} reports a wrong procedure; the claim is reviewed before payment.' },
  losVent: { n: 19, sev: 'err', tab: 'pcs', title: 'Procedure inconsistent with length of stay', msg: '{code} (ventilation over 96 hours) needs a stay of at least 4 days; this stay is {los} days.' },
  unspecified: { n: 20, sev: 'warn', tab: 'dx', title: 'Unspecified laterality', msg: '{code} has an unspecified side. Inpatient records should document right, left or bilateral; code the specific one.' },
});

module.exports = { MCE_AGES, MCE_EDITS };
