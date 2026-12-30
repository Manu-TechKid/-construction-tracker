export const CLEANING_TYPE_OPTIONS = [
  { value: 'general_clean', label: 'General Clean', color: 'primary' },
  { value: 'touch_up', label: 'Touch-Up', color: 'info' },
  { value: 'heavy_clean', label: 'Heavy Clean', color: 'warning' },
  { value: 'move_in', label: 'Move-In', color: 'success' },
  { value: 'move_out', label: 'Move-Out', color: 'secondary' },
  { value: 'other', label: 'Other Service', color: 'default' },
];

export const RETURN_REASON_OPTIONS = [
  { value: 'touch_up', label: 'Touch-Up' },
  { value: 'painting', label: 'Re-clean (Painting)' },
  { value: 'reclean', label: 'General Re-clean' },
  { value: 'missing_task', label: 'Incomplete Task' },
  { value: 'manager_request', label: 'Manager Request' },
  { value: 'other', label: 'Other' },
];

export const PAYMENT_MODE_OPTIONS = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'per_unit', label: 'Per Apartment' },
  { value: 'contract', label: 'Contract' },
];

export const RECURRENCE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly (Every 2 weeks)' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'custom', label: 'Custom Schedule' },
];

export const DEFAULT_CHECKLIST_ITEMS = [
  { key: 'kitchen', label: 'Kitchen', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'appliances', label: 'Appliances', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'washer', label: 'Washer', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'dryer', label: 'Dryer', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'bathrooms', label: 'Bathrooms', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'floors', label: 'Floors', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'windows', label: 'Windows', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'doors', label: 'Doors', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'cabinets', label: 'Cabinets', completed: false, isPending: false, isCustom: false, note: '' },
];

export const getCleaningTypeMeta = (value) =>
  CLEANING_TYPE_OPTIONS.find(o => o.value === value) || { value: 'general_clean', label: 'General Clean', color: 'default' };

export const getReturnReasonLabel = (value) =>
  RETURN_REASON_OPTIONS.find(o => o.value === value)?.label || value || 'Other';

export const formatRecurrenceLabel = (pattern) =>
  RECURRENCE_OPTIONS.find(r => r.value === pattern)?.label || pattern || '';

export const getStaticPhotoUrl = (rawUrl) => {
  if (!rawUrl) return '';
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const apiBase = (process.env.REACT_APP_API_URL || 'https://construction-tracker-webapp.onrender.com/api/v1')
    .trim()
    .replace(/\/+$/, '');
  const origin = apiBase.replace(/\/api\/v1$/i, '');
  return rawUrl.startsWith('/') ? `${origin}${rawUrl}` : `${origin}/uploads/photos/${rawUrl}`;
};

export const calcHoursFromClock = (clockIn, clockOut, breakMinutes = 0) => {
  if (!clockIn || !clockOut) return 0;
  const m1 = String(clockIn).match(/^(\d{1,2}):(\d{2})$/);
  const m2 = String(clockOut).match(/^(\d{1,2}):(\d{2})$/);
  if (!m1 || !m2) return 0;
  const diff = (Number(m2[1]) * 60 + Number(m2[2])) - (Number(m1[1]) * 60 + Number(m1[2])) - (Number(breakMinutes) || 0);
  return diff > 0 ? Number((diff / 60).toFixed(2)) : 0;
};

export const money = (val) => `$${Number(val || 0).toFixed(2)}`;
