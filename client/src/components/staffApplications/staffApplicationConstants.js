export const DSJ_LOGO_URL =
  'https://res.cloudinary.com/dwqxiigpd/image/upload/v1756186310/dsj-logo_mb3npa.jpg';

export const POSITION_OPTIONS = [
  { value: 'cleaning_technician', label: 'Cleaning Technician' },
  { value: 'housekeeper', label: 'Housekeeper' },
  { value: 'janitorial_staff', label: 'Janitorial Staff' },
  { value: 'team_lead', label: 'Team Lead' },
];

export const EMPLOYMENT_PREFERENCE_OPTIONS = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'on_call_flexible', label: 'On-call / Flexible' },
];

export const CLEANING_SKILL_OPTIONS = [
  { value: 'apartment_turnovers', label: 'Apartment turnovers' },
  { value: 'office_commercial', label: 'Office / commercial' },
  { value: 'common_areas_halls', label: 'Common areas / halls' },
  { value: 'deep_cleaning', label: 'Deep cleaning' },
  { value: 'restroom_sanitizing', label: 'Restroom sanitizing' },
  { value: 'floor_carpet_care', label: 'Floor / carpet care' },
  { value: 'safe_chemicals', label: 'Safe use of cleaning chemicals' },
  { value: 'cleaning_equipment', label: 'Cleaning equipment / machines' },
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
  { value: 'cleaning', label: 'Cleaning Staff' },
  { value: 'construction', label: 'Construction / General Labor' },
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

export const labelForPosition = (val) =>
  POSITION_OPTIONS.find((p) => p.value === val)?.label || val;

export const labelForSkill = (val) =>
  CLEANING_SKILL_OPTIONS.find((s) => s.value === val)?.label || val;

export const labelForEmploymentPreference = (val) =>
  EMPLOYMENT_PREFERENCE_OPTIONS.find((e) => e.value === val)?.label || '—';

export const createEmptyWeeklyAvailability = () =>
  DAYS_OF_WEEK.map((day) => ({
    day,
    available: false,
    preferredStart: '',
    preferredEnd: '',
  }));
