/* CODIVIA platform — department icon (Bootstrap Icons) */

// Department key -> Bootstrap Icons name (https://icons.getbootstrap.com)
const DEPT_ICONS = {
  ED_PRO: 'truck-front',
  ED_FAC: 'hospital',
  EM: 'clipboard2-pulse',
  IM: 'lungs',
  FP: 'people-fill',
  ORTHO: 'person-arms-up',
  CARDIO: 'heart-pulse',
  GI: 'capsule',
  OBGYN: 'gender-female',
  DERM: 'droplet-half',
  ANES: 'eyedropper',
  GENSURG: 'scissors',
  PEDS: 'emoji-smile',
  URO: 'droplet',
  ENT: 'ear',
  HEMONC: 'activity',
  IP: 'hospital-fill',
  HCC: 'clipboard-data',
  HH: 'house-heart',
  OP: 'building',
  HOSP: 'heart-fill',
  SNF: 'building-fill-add',
  CDI: 'file-earmark-medical',
  AUDIT: 'shield-check',
  RAD: 'radioactive',
  PATH: 'virus2',
  ANCIL: 'journal-medical',
  IVR: 'bandaid',
  DENIAL: 'arrow-repeat',
  DME: 'person-wheelchair',
  // Chart Library Standard departments
  OPED_ED: 'truck-front',
  OPED_UC: 'bandaid',
  OPED_OPCL: 'building',
  FACIP_IPM: 'hospital-fill',
  FACIP_ICU: 'activity',
  FACIP_IPSURG: 'hospital',
  PROF_PC: 'clipboard2-pulse',
  PROF_CARD: 'heart-pulse',
  PROF_PULM: 'lungs',
  PROF_ENDO: 'droplet-half',
  PROF_PEDS: 'emoji-smile',
  SURG_GS: 'scissors',
  SURG_ORTH: 'person-arms-up',
  SURG_OBG: 'gender-female',
  SURG_URO: 'droplet',
  SURG_ENT: 'ear',
  ANES_ANES: 'eyedropper',
  HCC_MA: 'clipboard-data',
  HCC_ACA: 'clipboard-data',
  HCC_MCD: 'clipboard-data',
  RAD_RAD: 'radioactive',
  PATH_PATH: 'virus2',
  BILL: 'receipt',
  ARC: 'telephone',
};

// Built-in departments use the icon set above; a department an admin created shows its own
// icon (the emoji saved with it), else a generic clipboard.
export function DeptIcon({ dept, icon }) {
  if (!DEPT_ICONS[dept] && icon) return <span className="dept-emoji" aria-hidden="true">{icon}</span>;
  const name = DEPT_ICONS[dept] || 'clipboard2-pulse';
  return <i className={'bi bi-' + name} aria-hidden="true" />;
}
