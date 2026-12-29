// Departments, systems and diseases of the "CODIVIA Chart Library Standard & Department Plan" v1.0 (29 Dec 2026).
// Departments + systems = its folder tree (section 20), diseases = its condition tables (sections 13-19). A system
// with an empty list is in the tree without named conditions: admins add those. Loaded by scripts/seedLibrary.js.
// Only what the plan names for that department: never copy conditions from another one (user 2026-12-29).
// key = the plan's service line + department code (CDV-OPED-ED-… → OPED_ED).

const PRIMARY_CARE = {
  Cardiovascular: ['Hypertension management', 'CAD follow-up', 'Hyperlipidemia'],
  Respiratory: ['Asthma control visit', 'COPD maintenance', 'Upper respiratory infection'],
  Endocrine: ['Type 2 diabetes', 'Hypothyroidism', 'Obesity with BMI'],
  Genitourinary: [],
  Musculoskeletal: [],
  'Mental Health': [],
  Preventive: ['Annual wellness visit', 'Screening referrals', 'Immunizations'],
};

const ED = {
  Cardiovascular: ['Chest pain / CAD', 'Acute MI', 'Heart failure exacerbation', 'Atrial fibrillation with RVR'],
  Respiratory: ['Pneumonia', 'COPD exacerbation', 'Asthma exacerbation', 'Pulmonary embolism'],
  Digestive: ['Abdominal pain / appendicitis', 'GI bleed', 'Cholecystitis', 'Small bowel obstruction'],
  Endocrine: ['DKA / HHS', 'Hypoglycemia', 'Thyroid storm', 'Diabetic foot infection'],
  Genitourinary: ['UTI / pyelonephritis', 'Renal colic', 'AKI', 'Urinary retention'],
  Musculoskeletal: ['Low back pain'],
  'Injury / Trauma': ['Fractures (wrist, ankle, hip)', 'Lacerations', 'Sprains'],
  Infectious: ['Sepsis screen', 'Cellulitis', 'COVID-19 / influenza', 'Fever of unknown origin'],
  Nervous: [],
  'Mental Health': [],
};

const GENSURG = {
  Digestive: ['Lap cholecystectomy', 'Appendectomy', 'Inguinal / ventral hernia repair', 'Colectomy'],
  Endocrine: ['Thyroidectomy'],
  Integumentary: [],
  Neoplasm: ['Breast biopsy / lumpectomy'],
};
const ORTHO = {
  Musculoskeletal: ['Knee arthroscopy with meniscectomy', 'Total knee / hip arthroplasty', 'Carpal tunnel release', 'Rotator cuff repair'],
  'Injury / Trauma': ['ORIF wrist / ankle / hip fracture'],
};
const OBGYN = {
  Obstetrics: ['Cesarean and vaginal delivery (global OB)'],
  Genitourinary: ['Hysterectomy', 'D&C', 'Tubal ligation'],
};
const URO = { Genitourinary: ['TURP', 'Cystoscopy with stent'] };
const ENT = { Respiratory: ['Tonsillectomy', 'Septoplasty', 'Sinus surgery'], Ear: [] };

const IPM = {
  Cardiovascular: ['NSTEMI / STEMI with cath', 'Acute-on-chronic heart failure', 'Atrial fibrillation with anticoagulation'],
  Respiratory: ['Pneumonia with respiratory failure', 'COPD exacerbation with ventilation', 'Pulmonary embolism'],
  Endocrine: ['DKA', 'Hyperosmolar state', 'Diabetes with multiple complications'],
  Genitourinary: ['AKI on CKD', 'Urosepsis', 'ESRD with dialysis'],
  Infectious: ['Sepsis with organ dysfunction', 'COVID-19 with pneumonia', 'Cellulitis with abscess drainage'],
  Digestive: [],
  Nervous: [],
};

const HCC = {
  Endocrine: ['Diabetes', 'Morbid obesity'],
  Cardiovascular: ['Heart failure', 'Atrial fibrillation', 'Old MI', 'Unstable angina'],
  Genitourinary: ['Chronic kidney disease'],
  Respiratory: ['COPD', 'Chronic respiratory failure with hypoxia', 'Oxygen dependence'],
  Vascular: ['PVD', 'DVT', 'Aortic aneurysm'],
  'Behavioural and neuro': ['Major depression', 'Bipolar disorder', "Parkinson's disease", 'Seizure disorder', 'Dementia'],
  Neoplasm: ['Cancer'],
};

const only = (systems, ...names) => Object.fromEntries(names.map((name) => [name, systems[name] || []]));
const none = (...names) => only({}, ...names);

const SPECIALTY = 'specialty';
const SETTING = 'setting';
const VISIT = ['ICD10CM', 'EM', 'CPT', 'HCPCS'];
const STAY = ['ICD10CM', 'ICD10PCS', 'DRG'];
const SURGERY = ['ICD10CM', 'CPT', 'HCPCS'];
const REPORT = ['ICD10CM', 'CPT', 'MOD'];
const RISK = ['ICD10CM', 'HCC'];
const ACCOUNT = ['CPT', 'ICD10CM'];

const CHART_LIBRARY = [
  { key: 'OPED_ED', name: 'Emergency Department (ED)', icon: '🚑', group: SETTING, elements: VISIT, systems: ED },
  { key: 'OPED_UC', name: 'Urgent Care', icon: '🩹', group: SETTING, elements: VISIT, systems: none('Respiratory', 'Injury / Trauma', 'Integumentary', 'Infectious', 'Genitourinary') },
  { key: 'OPED_OPCL', name: 'Outpatient Clinic', icon: '🏨', group: SETTING, elements: VISIT, systems: none('Cardiovascular', 'Respiratory', 'Digestive') },
  { key: 'FACIP_IPM', name: 'Inpatient Medicine', icon: '🏥', group: SETTING, elements: STAY, systems: IPM },
  { key: 'FACIP_ICU', name: 'Intensive Care (ICU)', icon: '🫀', group: SETTING, elements: STAY, systems: none('Respiratory', 'Infectious', 'Cardiovascular', 'Nervous') },
  { key: 'FACIP_IPSURG', name: 'Inpatient Surgery', icon: '🏥', group: SETTING, elements: STAY, systems: none('Digestive', 'Musculoskeletal', 'Cardiovascular') },
  { key: 'PROF_PC', name: 'Primary Care (E/M)', icon: '🩺', group: SPECIALTY, elements: VISIT, systems: PRIMARY_CARE },
  { key: 'PROF_CARD', name: 'Cardiology Clinic', icon: '❤️', group: SPECIALTY, elements: VISIT, systems: none('Cardiovascular') },
  { key: 'PROF_PULM', name: 'Pulmonology Clinic', icon: '🫁', group: SPECIALTY, elements: VISIT, systems: none('Respiratory') },
  { key: 'PROF_ENDO', name: 'Endocrinology Clinic', icon: '🧪', group: SPECIALTY, elements: VISIT, systems: none('Endocrine') },
  { key: 'PROF_PEDS', name: 'Pediatrics', icon: '🧒', group: SPECIALTY, elements: VISIT, systems: none('Respiratory', 'Infectious', 'Preventive') },
  { key: 'SURG_GS', name: 'General Surgery', icon: '🔪', group: SPECIALTY, elements: SURGERY, systems: GENSURG },
  { key: 'SURG_ORTH', name: 'Orthopedics', icon: '🦴', group: SPECIALTY, elements: SURGERY, systems: ORTHO },
  { key: 'SURG_OBG', name: 'OB/GYN', icon: '🤰', group: SPECIALTY, elements: VISIT, systems: OBGYN },
  { key: 'SURG_URO', name: 'Urology', icon: '💧', group: SPECIALTY, elements: SURGERY, systems: URO },
  { key: 'SURG_ENT', name: 'ENT', icon: '👂', group: SPECIALTY, elements: SURGERY, systems: ENT },
  { key: 'ANES_ANES', name: 'Anesthesia', icon: '💉', group: SPECIALTY, elements: REPORT, systems: none(...new Set([GENSURG, ORTHO, OBGYN, URO, ENT].flatMap(Object.keys))) }, // mirrors the Surgery systems
  { key: 'HCC_MA', name: 'HCC – Medicare Advantage', icon: '📈', group: SETTING, elements: RISK, systems: HCC },
  { key: 'HCC_ACA', name: 'HCC – ACA', icon: '📈', group: SETTING, elements: RISK, systems: only(HCC, 'Endocrine', 'Cardiovascular', 'Behavioural and neuro') },
  { key: 'HCC_MCD', name: 'HCC – Medicaid', icon: '📈', group: SETTING, elements: RISK, systems: only(HCC, 'Behavioural and neuro', 'Endocrine', 'Respiratory') },
  { key: 'RAD_RAD', name: 'Radiology', icon: '🩻', group: SETTING, elements: REPORT, systems: none('X-ray', 'CT', 'MRI', 'Ultrasound', 'Nuclear medicine') }, // level 3 = modality
  { key: 'PATH_PATH', name: 'Pathology / Lab', icon: '🧫', group: SETTING, elements: ['ICD10CM', 'CPT'], systems: none('Surgical pathology', 'Cytology', 'Laboratory') }, // level 3 = specimen type
  // Account charts have claim scenarios instead of diseases (section 19).
  {
    key: 'BILL',
    name: 'Medical Billing',
    icon: '🧾',
    group: SETTING,
    elements: ACCOUNT,
    systems: { 'Billing scenarios': ['Clean claim', 'Eligibility denial', 'Coding mismatch', 'Modifier error', 'Authorization missing', 'Timely filing', 'Duplicate', 'COB', 'Bundling denial', 'Medical necessity with appeal'] },
  },
  {
    key: 'ARC',
    name: 'AR Calling',
    icon: '📞',
    group: SETTING,
    elements: ACCOUNT,
    systems: { 'AR scenarios': ['Paid – posting pending', 'Denied', 'No claim on file', 'In process', 'Additional info requested', 'Paid to patient', 'Underpayment', 'Appeal status', 'Provider not found', 'Patient responsibility'] },
  },
];

module.exports = { CHART_LIBRARY };
