/**
 * Centralized module registry for sidebar visibility, route guards, and Super Admin UI.
 * Keep keys aligned with server/utils/modulesConfig.js.
 */

export const MODULE_GROUPS = [
  'Core Operations',
  'Workforce & Time',
  'Finance & Sales',
  'Reports & Admin',
];

export const MODULES = [
  // Core Operations
  { key: 'dashboard', label: 'Dashboard', group: 'Core Operations', description: 'Main executive overview and analytics' },
  { key: 'workerDashboard', label: 'My Assignments', group: 'Core Operations', description: 'Worker personal assignments view' },
  { key: 'generalCleaning', label: 'General Cleaning', group: 'Core Operations', description: 'Cleaning jobs, history, pending items & reports' },
  { key: 'managementCompanies', label: 'Management Co.', group: 'Core Operations', description: 'Property management companies' },
  { key: 'buildings', label: 'Buildings', group: 'Core Operations', description: 'Properties, apartments, paint specs & documents' },
  { key: 'workOrders', label: 'Work Orders', group: 'Core Operations', description: 'Work orders and work progress tracking' },
  { key: 'schedule', label: 'Schedule', group: 'Core Operations', description: 'Building schedule calendar' },
  { key: 'notes', label: 'Notes', group: 'Core Operations', description: 'Job & pending task notes' },
  { key: 'reminders', label: 'Reminders', group: 'Core Operations', description: 'Reminders and due alerts' },
  { key: 'calls', label: 'Calls', group: 'Core Operations', description: 'Client call logs and follow-up notifications' },
  { key: 'purchases', label: 'Purchases & Materials', group: 'Core Operations', description: 'Material purchases, receipts & inventory splits' },
  { key: 'apartmentSearch', label: 'Apartment Search', group: 'Core Operations', description: 'Search unit history across properties' },

  // Workforce & Time
  { key: 'myResume', label: 'My Resume', group: 'Workforce & Time', description: 'Worker personal resume submission' },
  { key: 'myPayStubs', label: 'My Pay Stubs', group: 'Workforce & Time', description: 'Worker personal pay stubs' },
  { key: 'workers', label: 'Workers', group: 'Workforce & Time', description: 'Worker directory and profiles' },
  { key: 'workerSchedules', label: 'Worker Schedules', group: 'Workforce & Time', description: 'Assign workers to shifts and sites' },
  { key: 'myTimeLogs', label: 'My Time Logs', group: 'Workforce & Time', description: 'Personal clock in/out and time logs' },
  { key: 'timeManagement', label: 'Time Management', group: 'Workforce & Time', description: 'Approve and manage employee time tracking' },
  { key: 'allTimeLogs', label: 'All Time Logs', group: 'Workforce & Time', description: 'View and edit all users time logs' },
  { key: 'workLogs', label: 'Work Logs', group: 'Workforce & Time', description: 'Review and approve daily work logs' },
  { key: 'workerManagement', label: 'Worker Management', group: 'Workforce & Time', description: 'Admin worker approvals and management' },
  { key: 'employeeProfiles', label: 'Employee Profiles', group: 'Workforce & Time', description: 'Review employee resumes/profiles' },
  { key: 'staffApplications', label: 'Applications & CVs', group: 'Workforce & Time', description: 'Hiring invite links and submitted applications' },

  // Finance & Sales
  { key: 'estimates', label: 'Project Estimates', group: 'Finance & Sales', description: 'Create, view and manage estimates' },
  { key: 'pendingApprovals', label: 'Pending Approvals', group: 'Finance & Sales', description: 'Projects waiting for approval' },
  { key: 'workOrderApproval', label: 'Work Order Approval', group: 'Finance & Sales', description: 'Approve completed or quoted work orders' },
  { key: 'invoices', label: 'Invoices', group: 'Finance & Sales', description: 'Billing, invoices and payment tracking' },
  { key: 'pricing', label: 'Customer Pricing', group: 'Finance & Sales', description: 'Client service rates and price sheets' },
  { key: 'vendors', label: 'Vendors', group: 'Finance & Sales', description: 'Suppliers and subcontractors' },
  { key: 'checks', label: 'Checks', group: 'Finance & Sales', description: 'Write, manage and print checks' },
  { key: 'payStubs', label: 'Pay Stubs', group: 'Finance & Sales', description: 'Manage and send employee pay stubs' },

  // Reports & Admin
  { key: 'payrollReport', label: 'Payroll Report', group: 'Reports & Admin', description: 'Payroll summaries and totals' },
  { key: 'hoursControl', label: 'Hours Control', group: 'Reports & Admin', description: 'Weekly hours control report' },
  { key: 'dailyScheduleReport', label: 'Daily Schedule', group: 'Reports & Admin', description: 'Daily schedule report' },
  { key: 'workContacts', label: 'Work Contacts', group: 'Reports & Admin', description: 'Directory of work contacts' },
  { key: 'userManagement', label: 'User Management', group: 'Reports & Admin', description: 'Approve, add and edit system users' },
  { key: 'buildingActivities', label: 'Building Activities', group: 'Reports & Admin', description: 'Building activity tracking logs' },
  { key: 'setup', label: 'Setup', group: 'Reports & Admin', description: 'Work types, subtypes and dropdown config' },
  { key: 'skills', label: 'Skills Management', group: 'Reports & Admin', description: 'Configure employee skills list' },
  { key: 'activityLog', label: 'Activity Log', group: 'Reports & Admin', description: 'Audit log (Super Admin only)', superuserOnly: true },
];

export const ASSIGNABLE_MODULES = MODULES.filter((m) => !m.superuserOnly);
export const ASSIGNABLE_MODULE_KEYS = ASSIGNABLE_MODULES.map((m) => m.key);
export const ALL_MODULE_KEYS = MODULES.map((m) => m.key);

export const DEFAULT_MODULES_BY_ROLE = {
  superuser: [...ALL_MODULE_KEYS],
  admin: ASSIGNABLE_MODULE_KEYS.filter((k) => !['workerDashboard', 'myResume', 'myPayStubs'].includes(k)),
  manager: [
    'dashboard', 'managementCompanies', 'buildings', 'workOrders', 'schedule', 'notes', 'reminders',
    'purchases', 'apartmentSearch',
    'workers', 'workerSchedules', 'myTimeLogs', 'timeManagement', 'employeeProfiles', 'staffApplications',
    'estimates', 'pendingApprovals', 'workOrderApproval', 'invoices', 'pricing', 'vendors', 'checks', 'payStubs',
    'payrollReport', 'hoursControl', 'dailyScheduleReport',
  ],
  supervisor: [
    'dashboard', 'managementCompanies', 'buildings', 'workOrders', 'schedule', 'notes', 'reminders',
    'purchases', 'apartmentSearch',
    'workers', 'workerSchedules', 'myTimeLogs', 'timeManagement', 'employeeProfiles', 'staffApplications',
    'estimates', 'pendingApprovals', 'workOrderApproval', 'pricing', 'vendors', 'checks', 'payStubs',
    'payrollReport', 'hoursControl', 'dailyScheduleReport',
  ],
  worker: [
    'workerDashboard', 'apartmentSearch', 'myResume', 'myPayStubs', 'myTimeLogs', 'purchases',
  ],
  notes_only: ['notes', 'estimates'],
  pending: [],
};

export const DEFAULT_VIEW_COSTS_BY_ROLE = {
  superuser: true,
  admin: true,
  manager: true,
  supervisor: true,
  worker: false,
  notes_only: false,
  pending: false,
};

export const getDefaultModulesForRole = (role) => [
  ...(DEFAULT_MODULES_BY_ROLE[role] || []),
];
