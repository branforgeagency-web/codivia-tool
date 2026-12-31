// College / company / other: the dropdown on sign-up. Same keys as backend config/users.js (ORGANIZATION_TYPES) and codivia-home.
export const ORGANIZATION_TYPES = [
  { key: 'college', label: 'College', nameLabel: 'College name', placeholder: 'e.g. ABC College of Allied Health' },
  { key: 'company', label: 'Company', nameLabel: 'Company name', placeholder: 'e.g. ABC Healthcare Pvt Ltd' },
  { key: 'other', label: 'Other', nameLabel: 'Organization or occupation', placeholder: 'e.g. Hospital, freelancer, self-learner' },
];

export const organizationTypeOf = (key) => ORGANIZATION_TYPES.find((t) => t.key === key) || null;
