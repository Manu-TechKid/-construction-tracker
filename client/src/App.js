import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ThemeProvider } from '@mui/material/styles';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { CssBaseline } from '@mui/material';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { store } from './app/store';
import { SettingsProvider } from './contexts/SettingsContext';
import { BuildingProvider } from './contexts/BuildingContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { useSettings } from './contexts/SettingsContext';
import { useAuth } from './hooks/useAuth';
import { createAppTheme } from './theme/theme';

// Layout Components
import DashboardLayout from './layouts/DashboardLayout';
import AuthLayout from './layouts/AuthLayout';

// Auth Components
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

// Main Pages
import Dashboard from './pages/dashboard/Dashboard';
import Buildings from './pages/buildings/Buildings';
import BuildingDetails from './pages/buildings/BuildingDetails';
import CreateBuilding from './pages/buildings/CreateBuilding';
import BuildingEdit from './pages/buildings/BuildingEdit';
import WorkOrders from './pages/workOrders/WorkOrders';
import WorkOrderForm from './pages/workOrders/WorkOrderForm';
import WorkOrderDetails from './pages/workOrders/WorkOrderDetails';
import WorkProgress from './pages/workOrders/WorkProgress';
import Workers from './pages/workers/Workers';
import CreateWorker from './pages/workers/CreateWorker';
import Reminders from './pages/reminders/Reminders';
import CreateReminder from './pages/reminders/CreateReminder';
import EditReminder from './pages/reminders/EditReminder';
import Invoices from './pages/invoices/Invoices';
import CreateInvoice from './pages/invoices/CreateInvoice';
import InvoiceDetails from './pages/invoices/InvoiceDetails';
import EditInvoice from './pages/invoices/EditInvoice';
import Profile from './pages/profile/Profile';
import Settings from './pages/settings/Settings';

// New Components
import NotesSheet from './components/notes/NotesSheet';
import ErrorBoundary from './components/common/ErrorBoundary';
import BuildingSchedule from './pages/scheduling/BuildingSchedule';
import WorkerDashboard from './pages/workers/WorkerDashboard';
import EditWorker from './pages/workers/EditWorker';
import WorkerDetails from './pages/workers/WorkerDetails';
import WorkerManagement from './pages/workers/WorkerManagement';
import UserManagement from './pages/admin/UserManagement';
import WorkOrderApproval from './pages/admin/WorkOrderApproval';
import TimeTrackingManagement from './pages/admin/TimeTrackingManagement';
import AdminWorkerManagement from './pages/admin/AdminWorkerManagement';
import AdminWorkLogs from './pages/admin/AdminWorkLogs';
import Setup from './pages/admin/Setup';
import SiteVisit from './pages/estimates/SiteVisit';
import ApartmentSearch from './pages/search/ApartmentSearch';
import WorkerSchedules from './pages/workers/WorkerSchedules';
import ProjectsPendingApproval from './pages/admin/ProjectsPendingApproval';
import CreateProjectEstimate from './pages/project-estimates/CreateProjectEstimate';
import EditProjectEstimate from './pages/project-estimates/EditProjectEstimate';
import ProjectEstimateDetails from './pages/project-estimates/ProjectEstimateDetails';
import ProjectEstimatesNew from './pages/estimates/ProjectEstimates';
import CustomerServicesPrices from './pages/pricing/CustomerServicesPrices';
import Calls from './pages/calls/Calls';
import TimeLogs from './pages/time-logs/TimeLogs';
import MyTimeLogs from './pages/time-logs/MyTimeLogs';
import PayrollReport from './pages/reports/PayrollReport';
import HoursControlReport from './pages/reports/HoursControlReport';
import DailyScheduleReport from './pages/reports/DailyScheduleReport';
import ActivityLog from './pages/admin/ActivityLog';
import GeneralCleaningPage from './pages/cleaning/GeneralCleaningPage';
import WorkContactsPage from './pages/workContacts/WorkContactsPage';
import SkillsManagementPage from './pages/settings/SkillsManagementPage';
import Vendors from './pages/vendors/Vendors';
import Checks from './pages/checks/Checks';
import MyResume from './pages/employeeProfiles/MyResume';
import EmployeeProfilesAdmin from './pages/employeeProfiles/EmployeeProfilesAdmin';
import MyPayStubs from './pages/payStubs/MyPayStubs';
import PayStubsAdmin from './pages/payStubs/PayStubsAdmin';
import BuildingActivityLog from './pages/buildingActivities/BuildingActivityLog';
import ManagementCompanies from './pages/managementCompanies/ManagementCompanies';
import Purchases from './pages/purchases/Purchases';
import PublicStaffApplication from './pages/staffApplications/PublicStaffApplication';
import StaffApplicationsAdmin from './pages/staffApplications/StaffApplicationsAdmin';

// Route Protection
import ProtectedRoute from './components/auth/ProtectedRoute';
import PublicRoute from './components/auth/PublicRoute';

// Role-based and module-based route wrapper
const RoleBasedRoute = ({ children, requiredPermissions, moduleKey, action = 'view', superuserOnly = false }) => {
  const { user, isSuperuser, hasPermission, canPerformAction } = useAuth();

  if (superuserOnly) {
    return isSuperuser ? children : <Navigate to="/unauthorized" replace />;
  }

  if (isSuperuser) {
    return children;
  }

  // Customized users are strictly controlled by moduleKey + action
  if (user?.useCustomPermissions && moduleKey) {
    if (!canPerformAction(moduleKey, action)) {
      return <Navigate to="/unauthorized" replace />;
    }
    return children;
  }

  // Non-customized users keep exact legacy role permissions
  if (requiredPermissions && !hasPermission(requiredPermissions)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Routes that previously had no requiredPermissions still enforce module access for custom users
  if (moduleKey && user?.useCustomPermissions && !canPerformAction(moduleKey, action)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

// Smart redirect to the first module the user is allowed to view
const WorkerRedirect = () => {
  const { getFirstAllowedRoute } = useAuth();
  return <Navigate to={getFirstAllowedRoute()} replace />;
};

const AppContent = () => {
  const { settings } = useSettings();
  const theme = createAppTheme(settings.theme);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <BuildingProvider>
          <NotificationProvider>
            <ErrorBoundary>
              <Routes>
                  {/* Public Routes */}
                  <Route path="/login" element={
                    <PublicRoute>
                      <AuthLayout>
                        <Login />
                      </AuthLayout>
                    </PublicRoute>
                  } />
                  <Route path="/register" element={
                    <PublicRoute>
                      <AuthLayout>
                        <Register />
                      </AuthLayout>
                    </PublicRoute>
                  } />
                  <Route path="/forgot-password" element={
                    <PublicRoute>
                      <AuthLayout>
                        <ForgotPassword />
                      </AuthLayout>
                    </PublicRoute>
                  } />

                  <Route path="/reset-password/:token" element={
                    <PublicRoute>
                      <AuthLayout>
                        <ResetPassword />
                      </AuthLayout>
                    </PublicRoute>
                  } />

                  {/* Public Tokenized Staff Application Form (accessible logged in or out) */}
                  <Route path="/apply/:token" element={<PublicStaffApplication />} />

                  {/* Protected Routes */}
                  <Route path="/" element={
                    <ProtectedRoute>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }>
                    {/* Default redirect based on role */}
                    <Route index element={<WorkerRedirect />} />
                    
                    {/* Main Dashboard - not for workers */}
                    <Route 
                      path="dashboard" 
                      element={
                        <RoleBasedRoute moduleKey="dashboard" requiredPermissions={['read:all', 'read:workorders']}>
                          <Dashboard />
                        </RoleBasedRoute>
                      } 
                    />
                    
                    {/* Worker Dashboard - only for workers */}
                    <Route 
                      path="worker-dashboard" 
                      element={
                        <RoleBasedRoute moduleKey="workerDashboard" requiredPermissions={['view:dashboard:worker']}>
                          <WorkerDashboard />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* General Cleaning Page */}
                    <Route 
                      path="general-cleaning" 
                      element={
                        <RoleBasedRoute moduleKey="generalCleaning" requiredPermissions={['read:all']}>
                          <GeneralCleaningPage />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Work Contacts */}
                    <Route 
                      path="work-contacts" 
                      element={
                        <RoleBasedRoute moduleKey="workContacts" requiredPermissions={['read:all']}>
                          <WorkContactsPage />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Vendors */}
                    <Route
                      path="vendors"
                      element={
                        <RoleBasedRoute moduleKey="vendors" requiredPermissions={['read:vendors']}>
                          <Vendors />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Checks */}
                    <Route
                      path="checks"
                      element={
                        <RoleBasedRoute moduleKey="checks" requiredPermissions={['read:checks']}>
                          <Checks />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Worker Resume / Application */}
                    <Route
                      path="my-resume"
                      element={<RoleBasedRoute moduleKey="myResume"><MyResume /></RoleBasedRoute>}
                    />

                    {/* Employee Profiles (Admin Review) */}
                    <Route
                      path="employee-profiles"
                      element={
                        <RoleBasedRoute moduleKey="employeeProfiles" requiredPermissions={['read:employeeprofiles']}>
                          <EmployeeProfilesAdmin />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Staff Applications & CVs (Tokenized Invite Links) */}
                    <Route
                      path="staff-applications"
                      element={
                        <RoleBasedRoute moduleKey="staffApplications" requiredPermissions={['read:employeeprofiles']}>
                          <StaffApplicationsAdmin />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Management Companies */}
                    <Route
                      path="management-companies"
                      element={
                        <RoleBasedRoute moduleKey="managementCompanies" requiredPermissions={['read:buildings']}>
                          <ManagementCompanies />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Purchases & Materials */}
                    <Route
                      path="purchases"
                      element={<RoleBasedRoute moduleKey="purchases"><Purchases /></RoleBasedRoute>}
                    />

                    {/* Buildings */}
                    <Route 
                      path="buildings" 
                      element={
                        <RoleBasedRoute moduleKey="buildings" requiredPermissions={['read:buildings']}>
                          <Buildings />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="buildings/create" 
                      element={
                        <RoleBasedRoute moduleKey="buildings" action="create" requiredPermissions={['create:buildings']}>
                          <CreateBuilding />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="buildings/:id/edit" 
                      element={
                        <RoleBasedRoute moduleKey="buildings" action="edit" requiredPermissions={['update:buildings']}>
                          <BuildingEdit />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="buildings/:id" 
                      element={
                        <RoleBasedRoute moduleKey="buildings" requiredPermissions={['read:buildings']}>
                          <BuildingDetails />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="buildings/:buildingId/site-visit" 
                      element={
                        <RoleBasedRoute moduleKey="buildings" requiredPermissions={['read:buildings']}>
                          <SiteVisit />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Work Orders */}
                    <Route 
                      path="work-orders" 
                      element={
                        <RoleBasedRoute moduleKey="workOrders" requiredPermissions={['read:workorders']}>
                          <WorkOrders />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="work-orders/new" 
                      element={
                        <RoleBasedRoute moduleKey="workOrders" action="create" requiredPermissions={['create:workorders']}>
                          <WorkOrderForm />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="work-orders/:id/edit" 
                      element={
                        <RoleBasedRoute moduleKey="workOrders" action="edit" requiredPermissions={['update:workorders']}>
                          <WorkOrderForm />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="work-orders/progress" 
                      element={
                        <RoleBasedRoute moduleKey="workOrders" requiredPermissions={['read:workorders']}>
                          <WorkProgress />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="work-orders/:id" 
                      element={
                        <RoleBasedRoute moduleKey="workOrders" requiredPermissions={['read:workorders']}>
                          <WorkOrderDetails />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Workers - not accessible by workers themselves */}
                    <Route 
                      path="workers" 
                      element={
                        <RoleBasedRoute moduleKey="workers" requiredPermissions={['read:workers']}>
                          <Workers />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="workers/create" 
                      element={
                        <RoleBasedRoute moduleKey="workers" action="create" requiredPermissions={['create:workers']}>
                          <CreateWorker />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="workers/:id" 
                      element={
                        <RoleBasedRoute moduleKey="workers" requiredPermissions={['read:workers']}>
                          <WorkerManagement />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="workers/:id/details" 
                      element={
                        <RoleBasedRoute moduleKey="workers" requiredPermissions={['read:workers']}>
                          <WorkerDetails />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="workers/:id/edit" 
                      element={
                        <RoleBasedRoute moduleKey="workers" action="edit" requiredPermissions={['update:workers']}>
                          <EditWorker />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Worker Schedules */}
                    <Route 
                      path="worker-schedules" 
                      element={
                        <RoleBasedRoute moduleKey="workerSchedules" requiredPermissions={['read:schedules']}>
                          <WorkerSchedules />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Time Management */}
                    <Route 
                      path="time-tracking-management" 
                      element={
                        <RoleBasedRoute moduleKey="timeManagement" requiredPermissions={['view:costs', 'manage:users']}>
                          <TimeTrackingManagement />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Admin Worker Management */}
                    <Route 
                      path="admin-worker-management" 
                      element={
                        <RoleBasedRoute moduleKey="workerManagement" requiredPermissions={['manage:users']}>
                          <AdminWorkerManagement />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Admin Work Logs Management */}
                    <Route 
                      path="admin-work-logs" 
                      element={
                        <RoleBasedRoute moduleKey="workLogs" requiredPermissions={['manage:users']}>
                          <AdminWorkLogs />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Invoices - not for workers */}
                    <Route 
                      path="invoices" 
                      element={
                        <RoleBasedRoute moduleKey="invoices" requiredPermissions={['read:invoices']}>
                          <Invoices />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="invoices/create" 
                      element={
                        <RoleBasedRoute moduleKey="invoices" action="create" requiredPermissions={['create:invoices']}>
                          <CreateInvoice />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="invoices/:id" 
                      element={
                        <RoleBasedRoute moduleKey="invoices" requiredPermissions={['read:invoices']}>
                          <InvoiceDetails />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="invoices/:id/edit" 
                      element={
                        <RoleBasedRoute moduleKey="invoices" action="edit" requiredPermissions={['update:invoices']}>
                          <EditInvoice />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Pricing */}
                    <Route 
                      path="pricing" 
                      element={
                        <RoleBasedRoute moduleKey="pricing" requiredPermissions={['read:buildings']}>
                          <CustomerServicesPrices />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Calls */}
                    <Route
                      path="calls"
                      element={
                        <RoleBasedRoute moduleKey="calls" requiredPermissions={['read:all']}>
                          <Calls />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Time Logs */}
                    <Route 
                      path="time-logs" 
                      element={
                        <RoleBasedRoute moduleKey="allTimeLogs" requiredPermissions={['manage:users']}>
                          <TimeLogs />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="my-time-logs" 
                      element={<RoleBasedRoute moduleKey="myTimeLogs"><MyTimeLogs /></RoleBasedRoute>} 
                    />

                    <Route
                      path="my-pay-stubs"
                      element={<RoleBasedRoute moduleKey="myPayStubs"><MyPayStubs /></RoleBasedRoute>}
                    />


                    {/* Reminders */}
                    <Route 
                      path="reminders" 
                      element={
                        <RoleBasedRoute moduleKey="reminders" requiredPermissions={['read:reminders']}>
                          <Reminders />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="reminders/create" 
                      element={
                        <RoleBasedRoute moduleKey="reminders" action="create" requiredPermissions={['create:reminders']}>
                          <CreateReminder />
                        </RoleBasedRoute>
                      } 
                    />
                    <Route 
                      path="reminders/:id/edit" 
                      element={
                        <RoleBasedRoute moduleKey="reminders" action="edit" requiredPermissions={['update:reminders']}>
                          <EditReminder />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Notes */}
                    <Route 
                      path="notes" 
                      element={
                        <RoleBasedRoute moduleKey="notes" requiredPermissions={['read:notes']}>
                          <NotesSheet />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Schedule */}
                    <Route 
                      path="schedule" 
                      element={
                        <RoleBasedRoute moduleKey="schedule" requiredPermissions={['read:schedules']}>
                          <BuildingSchedule />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Apartment Search - accessible to all authenticated users */}
                    <Route 
                      path="apartment-search" 
                      element={<RoleBasedRoute moduleKey="apartmentSearch"><ApartmentSearch /></RoleBasedRoute>} 
                    />

                    {/* User Management - Comprehensive user management */}
                    <Route 
                      path="user-management" 
                      element={
                        <RoleBasedRoute moduleKey="userManagement" requiredPermissions={['manage:users']}>
                          <UserManagement />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Work Order Approval */}
                    <Route 
                      path="work-order-approval" 
                      element={
                        <RoleBasedRoute moduleKey="workOrderApproval" requiredPermissions={['view:costs', 'manage:users']}>
                          <WorkOrderApproval />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Pending Project Approval */}
                    <Route
                      path="projects-pending-approval"
                      element={
                        <RoleBasedRoute moduleKey="pendingApprovals" requiredPermissions={['view:costs', 'manage:users']}>
                          <ProjectsPendingApproval />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Project Estimates */}
                    <Route
                      path="estimates"
                      element={
                        <RoleBasedRoute moduleKey="estimates" requiredPermissions={['view:costs', 'read:estimates']}>
                          <ProjectEstimatesNew />
                        </RoleBasedRoute>
                      }
                    />
                    <Route
                      path="estimates/new"
                      element={
                        <RoleBasedRoute moduleKey="estimates" action="create" requiredPermissions={['create:workorders', 'create:estimates']}>
                          <CreateProjectEstimate />
                        </RoleBasedRoute>
                      }
                    />
                    <Route
                      path="estimates/:id"
                      element={
                        <RoleBasedRoute moduleKey="estimates" requiredPermissions={['view:costs', 'read:estimates']}>
                          <ProjectEstimateDetails />
                        </RoleBasedRoute>
                      }
                    />
                    <Route
                      path="estimates/:id/edit"
                      element={
                        <RoleBasedRoute moduleKey="estimates" action="edit" requiredPermissions={['create:workorders', 'update:estimates']}>
                          <EditProjectEstimate />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Building Activity Log - Admin Only */}
                    <Route
                      path="building-activities"
                      element={
                        <RoleBasedRoute moduleKey="buildingActivities" requiredPermissions={['manage:system']}>
                          <BuildingActivityLog />
                        </RoleBasedRoute>
                      }
                    />

                    {/* System Setup - Admin Only */}
                    <Route 
                      path="setup" 
                      element={
                        <RoleBasedRoute moduleKey="setup" requiredPermissions={['manage:system']}>
                          <Setup />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Profile and Settings - accessible to all */}
                    <Route path="profile" element={<Profile />} />
                    <Route path="settings" element={<Settings />} />
                    <Route 
                      path="settings/skills" 
                      element={
                        <RoleBasedRoute moduleKey="skills" requiredPermissions={['manage:system']}>
                          <SkillsManagementPage />
                        </RoleBasedRoute>
                      } 
                    />

                    {/* Reports */}
                    <Route 
                      path="reports/payroll"
                      element={
                        <RoleBasedRoute moduleKey="payrollReport" requiredPermissions={['view:costs', 'manage:users']}>
                          <PayrollReport />
                        </RoleBasedRoute>
                      }
                    />
                    <Route 
                      path="reports/hours-control"
                      element={
                        <RoleBasedRoute moduleKey="hoursControl" requiredPermissions={['view:costs', 'manage:users']}>
                          <HoursControlReport />
                        </RoleBasedRoute>
                      }
                    />
                    <Route 
                      path="reports/daily-schedule"
                      element={
                        <RoleBasedRoute moduleKey="dailyScheduleReport" requiredPermissions={['view:costs', 'manage:users']}>
                          <DailyScheduleReport />
                        </RoleBasedRoute>
                      }
                    />

                    <Route 
                      path="pay-stubs"
                      element={
                        <RoleBasedRoute moduleKey="payStubs" requiredPermissions={['view:costs', 'manage:users']}>
                          <PayStubsAdmin />
                        </RoleBasedRoute>
                      }
                    />

                    {/* Activity Log - Admin and Superuser */}
                    <Route 
                      path="activity-log"
                      element={
                        <RoleBasedRoute superuserOnly requiredPermissions={['manage:users']}>
                          <ActivityLog />
                        </RoleBasedRoute>
                      }
                    />
                  </Route>

                  {/* Unauthorized page */}
                  <Route 
                    path="/unauthorized" 
                    element={
                      <div style={{ padding: '4rem 2rem', textAlign: 'center', maxWidth: 480, margin: '0 auto' }}>
                        <h2 style={{ marginBottom: '0.75rem' }}>Access Denied</h2>
                        <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>
                          You don't have permission to access this module. Contact your Super Administrator to request access.
                        </p>
                        <a href="/" style={{ display: 'inline-block', padding: '0.6rem 1.4rem', background: '#17304B', color: '#fff', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}>
                          Go to Allowed Home
                        </a>
                      </div>
                    } 
                  />

                  {/* Catch all route */}
                  <Route path="*" element={<WorkerRedirect />} />
                </Routes>
            </ErrorBoundary>
            
            <ToastContainer
              position="top-right"
              autoClose={5000}
              hideProgressBar={false}
              newestOnTop={false}
              closeOnClick
              rtl={false}
              pauseOnFocusLoss
              draggable
              pauseOnHover
              theme={settings.theme}
            />
          </NotificationProvider>
        </BuildingProvider>
      </LocalizationProvider>
    </ThemeProvider>
  );
};

function App() {
  return (
    <Provider store={store}>
      <SettingsProvider>
        <AppContent />
      </SettingsProvider>
    </Provider>
  );
}

export default App;
