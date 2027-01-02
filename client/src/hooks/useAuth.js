import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../features/auth/authSlice';
import {
  ALL_MODULE_KEYS,
  DEFAULT_MODULES_BY_ROLE,
  DEFAULT_VIEW_COSTS_BY_ROLE,
} from '../constants/modulesConfig';

// Define role-based permissions
const ROLE_PERMISSIONS = {
  admin: [
    'read:all', 'create:all', 'update:all', 'delete:all',
    'read:buildings', 'create:buildings', 'update:buildings', 'delete:buildings',
    'read:workorders', 'create:workorders', 'update:workorders', 'delete:workorders',
    'read:workers', 'create:workers', 'update:workers', 'delete:workers',
    'read:invoices', 'create:invoices', 'update:invoices', 'delete:invoices',
    'read:vendors', 'create:vendors', 'update:vendors', 'delete:vendors',
    'read:checks', 'create:checks', 'update:checks', 'delete:checks', 'print:checks',
    'read:employeeprofiles', 'review:employeeprofiles', 'delete:employeeprofiles',
    'read:reminders', 'create:reminders', 'update:reminders', 'delete:reminders',
    'read:schedules', 'create:schedules', 'update:schedules', 'delete:schedules',
    'read:notes', 'create:notes', 'update:notes', 'delete:notes',
    'read:timetracking', 'create:timetracking', 'update:timetracking', 'delete:timetracking',
    'approve:timetracking', 'assign:workers', 'manage:users', 'view:costs', 'view:reports', 'approve:workers'
  ],
  manager: [
    'read:buildings', 'create:buildings', 'update:buildings', 'delete:buildings',
    'read:workorders', 'create:workorders', 'update:workorders', 'delete:workorders',
    'read:workers', 'create:workers', 'update:workers', 'delete:workers',
    'read:invoices', 'create:invoices', 'update:invoices', 'delete:invoices',
    'read:vendors', 'create:vendors', 'update:vendors', 'delete:vendors',
    'read:checks', 'create:checks', 'update:checks', 'delete:checks', 'print:checks',
    'read:employeeprofiles', 'review:employeeprofiles', 'delete:employeeprofiles',
    'read:reminders', 'create:reminders', 'update:reminders', 'delete:reminders',
    'read:schedules', 'create:schedules', 'update:schedules', 'delete:schedules',
    'read:notes', 'create:notes', 'update:notes', 'delete:notes',
    'read:timetracking', 'create:timetracking', 'update:timetracking', 'approve:timetracking',
    'assign:workers', 'view:costs', 'view:reports', 'approve:workers'
  ],
  supervisor: [
    'read:buildings', 'read:workorders', 'create:workorders', 'update:workorders',
    'read:workers', 'update:workers',
    'read:vendors',
    'read:checks', 'create:checks', 'update:checks', 'print:checks',
    'read:employeeprofiles',
    'read:reminders', 'create:reminders', 'update:reminders',
    'read:schedules', 'create:schedules', 'update:schedules',
    'read:notes', 'create:notes', 'update:notes',
    'read:timetracking', 'create:timetracking', 'update:timetracking',
    'assign:workers', 'view:costs'
  ],
  worker: [
    'read:workorders', 'update:workorders:own',
    'read:schedules:own', 'read:notes:own', 'create:notes:own',
    'read:timetracking:own', 'create:timetracking:own', 'update:timetracking:own',
    'view:dashboard:worker'
  ],
  notes_only: [
    'read:notes',
    'create:notes',
    'update:notes',
    'read:estimates',
    'create:estimates',
    'update:estimates'
  ]
};

// Map module keys to legacy permission prefixes so existing page buttons stay in sync
const MODULE_PERMISSION_PREFIX = {
  buildings: ['buildings', 'apartments'],
  managementCompanies: ['buildings'],
  workOrders: ['workorders'],
  workers: ['workers'],
  workerManagement: ['workers'],
  invoices: ['invoices'],
  vendors: ['vendors'],
  checks: ['checks'],
  employeeProfiles: ['employeeprofiles'],
  reminders: ['reminders'],
  schedule: ['schedules'],
  workerSchedules: ['schedules'],
  notes: ['notes'],
  timeManagement: ['timetracking'],
  estimates: ['estimates'],
};

const ACTION_MAP = {
  read: 'view',
  create: 'create',
  update: 'edit',
  delete: 'delete',
  review: 'edit',
  print: 'view',
  approve: 'edit',
};

export const useAuth = () => {
  const rawUser = useSelector(selectCurrentUser);

  // Normalize user object to have both id and _id for compatibility
  const user = rawUser ? {
    ...rawUser,
    id: rawUser._id || rawUser.id,
    _id: rawUser._id || rawUser.id
  } : null;

  const isSuperuser = user?.role === 'superuser';
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'manager';
  const isSupervisor = user?.role === 'supervisor';
  const isWorker = user?.role === 'worker';
  const isNotesOnly = user?.role === 'notes_only';

  const getAllowedModules = () => {
    if (!user || !user.role) return [];
    if (isSuperuser) return ALL_MODULE_KEYS;
    if (user.useCustomPermissions) {
      return Array.isArray(user.allowedModules)
        ? user.allowedModules.filter((k) => k !== 'activityLog')
        : [];
    }
    return DEFAULT_MODULES_BY_ROLE[user.role] || [];
  };

  const canAccessModule = (moduleKey) => {
    if (!user || !user.role || !moduleKey) return false;
    if (isSuperuser) return true;
    if (moduleKey === 'activityLog') return false;
    return getAllowedModules().includes(moduleKey);
  };

  const canPerformAction = (moduleKey, action = 'view') => {
    if (!user || !user.role || !moduleKey) return false;
    if (isSuperuser) return true;
    if (!canAccessModule(moduleKey)) return false;
    if (action === 'view') return true;
    if (user.useCustomPermissions && user.moduleActions && typeof user.moduleActions === 'object') {
      const cfg = user.moduleActions[moduleKey];
      if (cfg && typeof cfg[action] === 'boolean') {
        return cfg[action];
      }
    }
    return true;
  };

  const canViewCosts = () => {
    if (!user || !user.role) return false;
    if (isSuperuser) return true;
    if (user.useCustomPermissions && typeof user.canViewCosts === 'boolean') {
      return user.canViewCosts;
    }
    return Boolean(DEFAULT_VIEW_COSTS_BY_ROLE[user.role]);
  };

  const checkSinglePermissionForCustomUser = (permission) => {
    if (permission === 'view:costs') return canViewCosts();
    if (permission === 'manage:users') return canAccessModule('userManagement');
    if (permission === 'manage:system') {
      return canAccessModule('setup') || canAccessModule('skills') || canAccessModule('buildingActivities');
    }
    if (permission === 'manage:workLogs') return canAccessModule('workLogs');
    if (permission === 'view:reports') {
      return canAccessModule('payrollReport') || canAccessModule('hoursControl') || canAccessModule('dailyScheduleReport');
    }
    if (permission === 'view:dashboard:worker') return canAccessModule('workerDashboard');
    if (permission === 'assign:workers') return canAccessModule('workerSchedules') || canAccessModule('workOrders');
    if (permission === 'approve:workers') return canAccessModule('workerManagement') || canAccessModule('userManagement');
    if (permission === 'approve:timetracking') return canPerformAction('timeManagement', 'edit');
    if (permission === 'read:all') return false; // Never grant wildcard read:all to customized users

    // Handle action:resource or resource:action patterns
    const parts = String(permission).split(':');
    if (parts.length >= 2) {
      const [first, second] = parts;
      const actionKey = ACTION_MAP[first] || ACTION_MAP[second];
      const resource = ACTION_MAP[first] ? second : first;

      if (actionKey && resource) {
        const matchedModule = Object.entries(MODULE_PERMISSION_PREFIX).find(([, resources]) =>
          resources.includes(resource)
        );
        if (matchedModule) {
          return canPerformAction(matchedModule[0], actionKey);
        }
      }
    }

    // Fallback to underlying role permissions
    const rolePerms = ROLE_PERMISSIONS[user.role] || [];
    return rolePerms.includes(permission);
  };

  const hasPermission = (requiredPermissions) => {
    if (!user || !user.role) return false;
    if (isSuperuser) return true;

    const permissions = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions];

    // Customized users are evaluated strictly against their custom module & action permissions
    if (user.useCustomPermissions) {
      return permissions.some((p) => checkSinglePermissionForCustomUser(p));
    }

    // Non-customized Admin has all permissions (except superuser-only activityLog)
    if (isAdmin) return true;

    const userPermissions = ROLE_PERMISSIONS[user.role] || [];
    return permissions.some((permission) => userPermissions.includes(permission));
  };

  const canAccessWorkerDashboard = () => {
    if (isSuperuser) return true;
    if (user?.useCustomPermissions) return canAccessModule('workerDashboard');
    return user?.role === 'worker' || hasPermission(['view:dashboard:worker', 'read:all']);
  };

  const canAccessMainDashboard = () => {
    if (isSuperuser) return true;
    if (user?.useCustomPermissions) return canAccessModule('dashboard');
    return user?.role !== 'worker' || hasPermission(['read:all']);
  };

  const canManageUsers = () => {
    if (isSuperuser) return true;
    if (user?.useCustomPermissions) return canAccessModule('userManagement');
    return hasPermission(['manage:users', 'read:all']);
  };

  const canAssignWorkers = () => {
    if (isSuperuser) return true;
    if (user?.useCustomPermissions) return canAccessModule('workerSchedules') || canAccessModule('workOrders');
    return hasPermission(['assign:workers', 'read:all']);
  };

  const getFirstAllowedRoute = () => {
    const routePriority = [
      ['dashboard', '/dashboard'],
      ['workerDashboard', '/worker-dashboard'],
      ['notes', '/notes'],
      ['workOrders', '/work-orders'],
      ['generalCleaning', '/general-cleaning'],
      ['buildings', '/buildings'],
      ['schedule', '/schedule'],
      ['calls', '/calls'],
      ['reminders', '/reminders'],
      ['purchases', '/purchases'],
      ['apartmentSearch', '/apartment-search'],
      ['myTimeLogs', '/my-time-logs'],
      ['myResume', '/my-resume'],
      ['myPayStubs', '/my-pay-stubs'],
      ['estimates', '/estimates'],
      ['invoices', '/invoices'],
      ['checks', '/checks'],
      ['vendors', '/vendors'],
      ['workers', '/workers'],
      ['workerSchedules', '/worker-schedules'],
      ['userManagement', '/user-management'],
    ];
    for (const [key, path] of routePriority) {
      if (canAccessModule(key)) return path;
    }
    return '/profile';
  };

  return {
    user,
    isSuperuser,
    isAdmin,
    isManager,
    isSupervisor,
    isWorker,
    isNotesOnly,
    hasPermission,
    getAllowedModules,
    canAccessModule,
    canPerformAction,
    canAccessMainDashboard,
    canAccessWorkerDashboard,
    canViewCosts,
    canManageUsers,
    canAssignWorkers,
    getFirstAllowedRoute,
  };
};
