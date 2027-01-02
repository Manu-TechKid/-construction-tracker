/**
 * Centralized module registry & permission resolver for DSJ Construction Tracker.
 * Keep module keys aligned with client/src/constants/modulesConfig.js.
 */

const MODULES = [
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

const MODULE_MAP = new Map(MODULES.map((m) => [m.key, m]));
const ALL_MODULE_KEYS = MODULES.map((m) => m.key);
const ASSIGNABLE_MODULE_KEYS = MODULES.filter((m) => !m.superuserOnly).map((m) => m.key);

const DEFAULT_MODULES_BY_ROLE = {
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

const DEFAULT_VIEW_COSTS_BY_ROLE = {
  superuser: true,
  admin: true,
  manager: true,
  supervisor: true,
  worker: false,
  notes_only: false,
  pending: false,
};

function getDefaultModulesForRole(role) {
  return [...(DEFAULT_MODULES_BY_ROLE[role] || [])];
}

function getEffectiveAllowedModules(user) {
  if (!user) return [];
  if (user.role === 'superuser') return [...ALL_MODULE_KEYS];
  if (user.useCustomPermissions) {
    const raw = Array.isArray(user.allowedModules) ? user.allowedModules : [];
    return raw.filter((key) => MODULE_MAP.has(key) && !MODULE_MAP.get(key).superuserOnly);
  }
  return getDefaultModulesForRole(user.role);
}

function canUserAccessModule(user, moduleKey) {
  if (!user || !moduleKey) return false;
  if (user.role === 'superuser') return true;
  if (MODULE_MAP.get(moduleKey)?.superuserOnly) return false;
  return getEffectiveAllowedModules(user).includes(moduleKey);
}

function canUserPerformAction(user, moduleKey, action = 'view') {
  if (!user || !moduleKey) return false;
  if (user.role === 'superuser') return true;
  if (!canUserAccessModule(user, moduleKey)) return false;
  if (action === 'view') return true;

  if (user.useCustomPermissions && user.moduleActions && typeof user.moduleActions === 'object') {
    const cfg = user.moduleActions[moduleKey];
    if (cfg && typeof cfg[action] === 'boolean') {
      return cfg[action];
    }
  }
  return true;
}

function isUserAllowedToViewCosts(user) {
  if (!user) return false;
  if (user.role === 'superuser') return true;
  if (user.useCustomPermissions && typeof user.canViewCosts === 'boolean') {
    return user.canViewCosts;
  }
  return Boolean(DEFAULT_VIEW_COSTS_BY_ROLE[user.role]);
}

function methodToAction(method) {
  const m = (method || 'GET').toUpperCase();
  if (m === 'POST') return 'create';
  if (m === 'PATCH' || m === 'PUT') return 'edit';
  if (m === 'DELETE') return 'delete';
  return 'view';
}

const BUILDING_DEPENDENT_MODULES = [
  'dashboard', 'buildings', 'managementCompanies', 'workOrders', 'notes', 'schedule',
  'reminders', 'generalCleaning', 'purchases', 'estimates', 'invoices', 'apartmentSearch',
  'pricing', 'workerSchedules', 'buildingActivities', 'pendingApprovals', 'workOrderApproval',
  'dailyScheduleReport', 'hoursControl', 'payrollReport',
];

const WORKER_DEPENDENT_MODULES = [
  'workers', 'workerManagement', 'workOrders', 'schedule', 'workerSchedules', 'generalCleaning',
  'notes', 'timeManagement', 'allTimeLogs', 'workLogs', 'payStubs', 'payrollReport',
  'hoursControl', 'dailyScheduleReport', 'estimates', 'purchases', 'checks', 'reminders',
  'calls', 'employeeProfiles', 'staffApplications', 'dashboard',
];

/**
 * Resolves whether a customized (useCustomPermissions=true) user may access an API request.
 * Returns:
 *   { enforced: false } -> not a custom-permission user or self-service route; keep default role checks
 *   { enforced: true, allowed: true, module: '...' } -> explicitly granted by custom permissions
 *   { enforced: true, allowed: false, message: '...', statusCode: 403 } -> explicitly denied
 */
function checkApiModuleAccess(user, originalUrl, method) {
  if (!user) {
    return { enforced: true, allowed: false, statusCode: 401, message: 'You are not logged in!' };
  }
  if (user.role === 'superuser') {
    return { enforced: true, allowed: true, isSuperuser: true };
  }
  if (!user.useCustomPermissions) {
    return { enforced: false };
  }

  const cleanPath = String(originalUrl || '').split('?')[0].replace(/^\/api\/v1/, '') || '/';
  const action = methodToAction(method);
  const isRead = action === 'view';

  // Always allow core auth, self-profile, uploads, photos, and dropdown metadata reads
  if (
    cleanPath.startsWith('/auth') ||
    cleanPath === '/users/me' ||
    cleanPath === '/users/updateMe' ||
    cleanPath === '/users/deleteMe' ||
    cleanPath === '/users/updateMyPassword' ||
    cleanPath === '/users/logout' ||
    cleanPath.startsWith('/uploads') ||
    cleanPath.startsWith('/photos')
  ) {
    return { enforced: false };
  }

  // Activity Log is ALWAYS superuser-only
  if (cleanPath.startsWith('/activity-log')) {
    return { enforced: true, allowed: false, statusCode: 403, message: 'Activity Log is restricted to Super Administrators.' };
  }

  // Explicit permission editing & bank-details reveal are ALWAYS guarded
  if (/^\/users\/[^/]+\/permissions$/.test(cleanPath)) {
    return { enforced: true, allowed: false, statusCode: 403, message: 'Only Super Administrators can modify user permissions.' };
  }
  if (cleanPath === '/users/admin/reset-password') {
    return { enforced: false };
  }
  if (/^\/staff-applications\/[^/]+\/bank-details$/.test(cleanPath)) {
    return { enforced: false };
  }

  // Self-service time logs, resume, and pay stubs
  if (
    cleanPath.startsWith('/time-logs/clock-in') ||
    cleanPath.startsWith('/time-logs/clock-out') ||
    cleanPath.startsWith('/time-logs/status') ||
    cleanPath.startsWith('/time-logs/my-logs')
  ) {
    return checkSingleModule(user, 'myTimeLogs', action, 'My Time Logs');
  }
  if (cleanPath.startsWith('/employee-profiles/me')) {
    return checkSingleModule(user, 'myResume', action, 'My Resume');
  }
  if (cleanPath === '/pay-stubs/me') {
    return checkSingleModule(user, 'myPayStubs', action, 'My Pay Stubs');
  }

  // Analytics feeds dashboard / reports / cleaning widgets
  if (cleanPath.startsWith('/analytics')) {
    const ok = hasAnyModule(user, ['dashboard', 'workerDashboard', 'generalCleaning', 'payrollReport', 'hoursControl', 'dailyScheduleReport', 'invoices', 'estimates']);
    return ok
      ? { enforced: true, allowed: true, skipRoleCheck: false }
      : { enforced: true, allowed: false, statusCode: 403, message: 'You do not have permission to view analytics.' };
  }

  // Setup & skills dropdowns: read allowed for any logged-in user; writes require setup / skills
  if (cleanPath.startsWith('/setup')) {
    if (isRead) return { enforced: false };
    return checkSingleModule(user, 'setup', action, 'Setup');
  }
  if (cleanPath.startsWith('/skills')) {
    if (isRead) return { enforced: false };
    return checkSingleModule(user, 'skills', action, 'Skills Management');
  }

  // Shared reference reads for Buildings
  if (cleanPath.startsWith('/buildings')) {
    if (isRead && hasAnyModule(user, BUILDING_DEPENDENT_MODULES)) {
      return { enforced: true, allowed: true, skipRoleCheck: true };
    }
    return checkSingleModule(user, 'buildings', action, 'Buildings');
  }

  // Worker endpoints
  if (cleanPath.startsWith('/users/workers')) {
    if (isRead && hasAnyModule(user, WORKER_DEPENDENT_MODULES)) {
      return { enforced: true, allowed: true, skipRoleCheck: true };
    }
    return checkAnyModule(user, ['workers', 'workerManagement'], action, 'Workers');
  }
  if (/^\/users\/[^/]+\/(approval|skills|status|assignments)/.test(cleanPath)) {
    if (isRead && hasAnyModule(user, WORKER_DEPENDENT_MODULES)) {
      return { enforced: true, allowed: true, skipRoleCheck: true };
    }
    return checkAnyModule(user, ['workers', 'workerManagement', 'userManagement'], action, 'Workers');
  }

  // Admin user management endpoints
  if (cleanPath === '/users' || cleanPath.startsWith('/users/')) {
    if (isRead && hasAnyModule(user, ['userManagement', 'workers', 'workerManagement'])) {
      return { enforced: true, allowed: true, skipRoleCheck: false };
    }
    return checkSingleModule(user, 'userManagement', action, 'User Management');
  }

  // Module prefix table
  const rules = [
    { prefix: '/cleaning-jobs', modules: ['generalCleaning'], label: 'General Cleaning' },
    { prefix: '/management-companies', modules: ['managementCompanies'], readAlso: ['buildings'], label: 'Management Co.' },
    { prefix: '/work-orders', modules: ['workOrders'], readAlso: ['workOrderApproval', 'pendingApprovals', 'workerDashboard', 'dashboard', 'estimates'], writeAlso: ['workOrderApproval', 'pendingApprovals', 'workerDashboard'], label: 'Work Orders' },
    { prefix: '/schedules', modules: ['schedule'], readAlso: ['dailyScheduleReport', 'workerDashboard'], label: 'Schedule' },
    { prefix: '/worker-schedules', modules: ['workerSchedules'], readAlso: ['dailyScheduleReport', 'workerDashboard', 'schedule'], label: 'Worker Schedules' },
    { prefix: '/notes', modules: ['notes'], label: 'Notes' },
    { prefix: '/reminders', modules: ['reminders'], label: 'Reminders' },
    { prefix: '/calls', modules: ['calls'], label: 'Calls' },
    { prefix: '/purchases', modules: ['purchases'], label: 'Purchases & Materials' },
    { prefix: '/materials', modules: ['purchases'], label: 'Purchases & Materials' },
    { prefix: '/search', modules: ['apartmentSearch'], readAlso: ['dashboard', 'buildings', 'workOrders'], label: 'Apartment Search' },
    { prefix: '/time-tracking', modules: ['timeManagement'], readAlso: ['workerDashboard', 'payrollReport', 'hoursControl'], writeAlso: ['workerDashboard'], label: 'Time Management' },
    { prefix: '/time-logs', modules: ['allTimeLogs'], label: 'All Time Logs' },
    { prefix: '/work-logs', modules: ['workLogs'], writeAlso: ['workerDashboard'], readAlso: ['workerDashboard'], label: 'Work Logs' },
    { prefix: '/employee-profiles', modules: ['employeeProfiles'], label: 'Employee Profiles' },
    { prefix: '/staff-applications', modules: ['staffApplications'], label: 'Applications & CVs' },
    { prefix: '/employment', modules: ['workers', 'employeeProfiles', 'workerManagement'], label: 'Workers' },
    { prefix: '/project-estimates', modules: ['estimates'], readAlso: ['pendingApprovals', 'workOrderApproval'], writeAlso: ['pendingApprovals', 'workOrderApproval'], label: 'Project Estimates' },
    { prefix: '/invoices', modules: ['invoices'], label: 'Invoices' },
    { prefix: '/client-pricing', modules: ['pricing'], readAlso: ['estimates', 'invoices', 'workOrders'], label: 'Customer Pricing' },
    { prefix: '/vendors', modules: ['vendors'], readAlso: ['purchases', 'checks'], label: 'Vendors' },
    { prefix: '/checks', modules: ['checks'], label: 'Checks' },
    { prefix: '/pay-stubs', modules: ['payStubs'], label: 'Pay Stubs' },
    { prefix: '/reports', modules: ['payrollReport', 'hoursControl', 'dailyScheduleReport'], label: 'Reports' },
    { prefix: '/work-contacts', modules: ['workContacts'], label: 'Work Contacts' },
    { prefix: '/building-activities', modules: ['buildingActivities'], label: 'Building Activities' },
  ];

  const matched = rules.find((r) => cleanPath === r.prefix || cleanPath.startsWith(`${r.prefix}/`));
  if (!matched) {
    return { enforced: false };
  }

  const candidateModules = isRead
    ? [...matched.modules, ...(matched.readAlso || [])]
    : [...matched.modules, ...(matched.writeAlso || [])];

  // If user has a primary module, check the specific action (create/edit/delete).
  // If they only have a secondary helper module (e.g. estimates reading client-pricing), allow read only.
  const hasPrimary = matched.modules.some((m) => canUserAccessModule(user, m));
  if (hasPrimary) {
    return checkAnyModule(user, matched.modules, action, matched.label);
  }

  const helperList = isRead ? (matched.readAlso || []) : (matched.writeAlso || []);
  if (helperList.some((m) => canUserAccessModule(user, m))) {
    return { enforced: true, allowed: true, skipRoleCheck: true };
  }

  return {
    enforced: true,
    allowed: false,
    statusCode: 403,
    message: `You do not have permission to access ${matched.label}.`,
  };
}

function hasAnyModule(user, list) {
  return list.some((key) => canUserAccessModule(user, key));
}

function checkSingleModule(user, key, action, label) {
  if (!canUserAccessModule(user, key)) {
    return {
      enforced: true,
      allowed: false,
      statusCode: 403,
      message: `You do not have permission to access ${label}.`,
    };
  }
  if (!canUserPerformAction(user, key, action)) {
    return {
      enforced: true,
      allowed: false,
      statusCode: 403,
      message: `You do not have permission to ${action} in ${label}.`,
    };
  }
  return { enforced: true, allowed: true, skipRoleCheck: key !== 'userManagement' && key !== 'activityLog' };
}

function checkAnyModule(user, keys, action, label) {
  const allowedKeys = keys.filter((k) => canUserAccessModule(user, k));
  if (allowedKeys.length === 0) {
    return {
      enforced: true,
      allowed: false,
      statusCode: 403,
      message: `You do not have permission to access ${label}.`,
    };
  }
  if (!allowedKeys.some((k) => canUserPerformAction(user, k, action))) {
    return {
      enforced: true,
      allowed: false,
      statusCode: 403,
      message: `You do not have permission to ${action} in ${label}.`,
    };
  }
  const hasSensitive = allowedKeys.some((k) => k === 'userManagement' || k === 'activityLog');
  return { enforced: true, allowed: true, skipRoleCheck: !hasSensitive };
}

function sanitizeAllowedModules(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((k) => typeof k === 'string' && MODULE_MAP.has(k) && !MODULE_MAP.get(k).superuserOnly))];
}

function sanitizeModuleActions(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const result = {};
  Object.keys(obj).forEach((key) => {
    if (!MODULE_MAP.has(key) || MODULE_MAP.get(key).superuserOnly) return;
    const entry = obj[key];
    if (!entry || typeof entry !== 'object') return;
    result[key] = {
      create: entry.create !== false,
      edit: entry.edit !== false,
      delete: entry.delete !== false,
    };
  });
  return result;
}

module.exports = {
  MODULES,
  ALL_MODULE_KEYS,
  ASSIGNABLE_MODULE_KEYS,
  DEFAULT_MODULES_BY_ROLE,
  DEFAULT_VIEW_COSTS_BY_ROLE,
  getDefaultModulesForRole,
  getEffectiveAllowedModules,
  canUserAccessModule,
  canUserPerformAction,
  isUserAllowedToViewCosts,
  checkApiModuleAccess,
  sanitizeAllowedModules,
  sanitizeModuleActions,
};
