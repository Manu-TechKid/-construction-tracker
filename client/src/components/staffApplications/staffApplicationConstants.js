export const DSJ_LOGO_URL =
  'https://res.cloudinary.com/dwqxiigpd/image/upload/v1756186310/dsj-logo_mb3npa.jpg';

export const DSJ_FOOTER_TEXT =
  '651 Pullman Place, Gaithersburg, MD 20877 · +1 (240) 877-3053 · info@servicesdsj.com · www.servicesdsj.com';

export const MARYLAND_LIE_DETECTOR_NOTICE =
  'UNDER MARYLAND LAW, AN EMPLOYER MAY NOT REQUIRE OR DEMAND, AS A CONDITION OF EMPLOYMENT, PROSPECTIVE EMPLOYMENT, OR CONTINUED EMPLOYMENT, THAT AN INDIVIDUAL SUBMIT TO OR TAKE A LIE DETECTOR OR SIMILAR TEST. AN EMPLOYER WHO VIOLATES THIS LAW IS GUILTY OF A MISDEMEANOR AND SUBJECT TO A FINE NOT EXCEEDING $100.';

export const CONTACT_METHOD_OPTIONS = ['Phone call', 'Text message', 'Email'];

export const CLEANING_POSITION_OPTIONS = [
  'Cleaning Technician',
  'Housekeeper',
  'Janitorial Staff',
  'Site Cleaner',
  'Team Lead',
];

export const CONSTRUCTION_POSITION_OPTIONS = [
  'General Laborer',
  'Painter',
  'Maintenance Technician',
  'Mason Helper',
  'Carpenter Helper',
  'Steel / Rebar Helper',
  'Electrical Helper',
  'Plumbing Helper',
  'Equipment / Tool Operator',
];

// Kept for backward display of legacy snake_case values
const LEGACY_POSITION_LABELS = {
  cleaning_technician: 'Cleaning Technician',
  housekeeper: 'Housekeeper',
  janitorial_staff: 'Janitorial Staff',
  team_lead: 'Team Lead',
};

export const EMPLOYMENT_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'On-call / Flexible',
  'Contract',
];

export const PAY_SCHEDULE_OPTIONS = ['Daily', 'Weekly', 'Every two weeks'];

export const CLEANING_SKILL_OPTIONS = [
  'Apartment turnovers',
  'Office / commercial',
  'Common areas / halls',
  'Deep cleaning',
  'Restroom sanitizing',
  'Floor / carpet care',
  'Safe use of cleaning chemicals',
  'Cleaning equipment / machines',
  'Post-construction cleanup',
  'Pressure washing',
];

const LEGACY_SKILL_LABELS = {
  apartment_turnovers: 'Apartment turnovers',
  office_commercial: 'Office / commercial',
  common_areas_halls: 'Common areas / halls',
  deep_cleaning: 'Deep cleaning',
  restroom_sanitizing: 'Restroom sanitizing',
  floor_carpet_care: 'Floor / carpet care',
  safe_chemicals: 'Safe use of cleaning chemicals',
  cleaning_equipment: 'Cleaning equipment / machines',
};

export const TRADE_SKILL_OPTIONS = [
  'Painting',
  'Drywall',
  'Finishing',
  'Concrete mixing',
  'Carpentry repairs',
  'Basic plumbing repairs',
  'Basic electrical tasks',
  'Flooring / tile',
  'Basic tool handling',
  'Material handling / lifting',
  'Scaffolding assistance',
  'Site maintenance',
];

export const CERTIFICATION_OPTIONS = [
  'Can follow safety instructions',
  'OSHA 10',
  'OSHA 30',
  'EPA Lead-Safe (RRP)',
  'First Aid / CPR',
  'Forklift / aerial lift',
];

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const APPLICATION_STATUS_META = {
  invited: { label: 'Link Sent', color: 'default' },
  submitted: { label: 'Submitted', color: 'warning' },
  under_review: { label: 'Under Review', color: 'info' },
  approved: { label: 'Approved', color: 'primary' },
  hired: { label: 'Hired', color: 'success' },
  rejected: { label: 'Rejected', color: 'error' },
};

export const APPLICATION_TYPE_OPTIONS = [
  { value: 'unified', label: 'All Trades & Cleaning (Unified)' },
  { value: 'cleaning', label: 'Cleaning Staff' },
  { value: 'construction', label: 'Construction / Maintenance' },
  { value: 'general', label: 'General Staff' },
];

export const getApiBaseUrl = () => {
  const defaultUrl = 'https://construction-tracker-webapp.onrender.com/api/v1';
  const envUrl = (process.env.REACT_APP_API_URL || '').trim();
  return (/^https?:\/\//i.test(envUrl) ? envUrl : defaultUrl).replace(/\/+$/, '');
};

export const getFullUploadUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const origin = getApiBaseUrl().replace(/\/api\/v1$/i, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
};

export const labelForPosition = (val) => LEGACY_POSITION_LABELS[val] || val;
export const labelForSkill = (val) => LEGACY_SKILL_LABELS[val] || val;

const LEGACY_PREF_LABELS = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  on_call_flexible: 'On-call / Flexible',
  contract: 'Contract',
};

export const labelForEmploymentPreference = (val) => LEGACY_PREF_LABELS[val] || val || '—';

export const formatBool = (val) => (val === true ? 'Yes' : val === false ? 'No' : '—');

export const createEmptyWeeklyAvailability = () =>
  DAYS_OF_WEEK.map((day) => ({
    day,
    available: false,
    preferredStart: '',
    preferredEnd: '',
  }));

export const createEmptyEmployer = () => ({
  company: '',
  jobTitle: '',
  fromMonth: '',
  toMonth: '',
  employerPhone: '',
  reasonForLeaving: '',
  mainDuties: '',
});
