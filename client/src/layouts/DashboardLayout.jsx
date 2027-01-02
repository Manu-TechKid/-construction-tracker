import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  useMediaQuery,
  Avatar,
  Menu,
  MenuItem,
  Button,
  Collapse,
  Tooltip,
  TextField,
  InputAdornment,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Business as BusinessIcon,
  Assignment as AssignmentIcon,
  People as PeopleIcon,
  Receipt as ReceiptIcon,
  AccountBalance as BankIcon,
  FactCheck as VendorIcon,
  NotificationsActive as ReminderIcon,
  Note as NoteIcon,
  Schedule as ScheduleIcon,
  Person as PersonIcon,
  Settings as SettingsIcon,
  Logout as LogoutIcon,
  Work as WorkIcon,
  Assignment as WorkLogIcon,
  Search as SearchIcon,
  AccessTime as TimeIcon,
  Approval as ProjectApprovalIcon,
  AttachMoney as PricingIcon,
  Call as CallIcon,
  Assessment as AssessmentIcon,
  CleaningServices as CleaningServicesIcon,
  Description as DescriptionIcon,
  EventNote as EventNoteIcon,
  Logout as LogoutIconDrawer,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  ExpandLess as ExpandLessIcon,
  ExpandMore as ExpandMoreIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  History as HistoryIcon,
  Clear as ClearIcon,
  ShoppingCart as CartIcon,
} from '@mui/icons-material';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logout } from '../features/auth/authSlice';
import { useGetCurrentUserQuery } from '../features/auth/authApiSlice';
import { useAuth } from '../hooks/useAuth';
import BuildingSelector from '../components/common/BuildingSelector';
import MobileNavigation from '../components/layout/MobileNavigation';
import NotificationComponent from '../components/Notifications/NotificationComponent';
import ClockInOut from '../components/time-logs/ClockInOut';

const EXPANDED_DRAWER_WIDTH = 272;
const COLLAPSED_DRAWER_WIDTH = 72;

const GROUP_ORDER = [
  'Core Operations',
  'Workforce & Time',
  'Finance & Sales',
  'Reports & Admin',
];

const readStoredJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
};

const writeStoredJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // ignore storage errors
  }
};

const DashboardLayout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [navSearch, setNavSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { user, isSuperuser, isWorker, isNotesOnly, canAccessModule } = useAuth();

  const userKey = user?._id || user?.id || 'guest';
  const prefsKey = `ct_sidebar_prefs_${userKey}`;
  const usageKey = `ct_sidebar_usage_${userKey}`;

  const [collapsed, setCollapsed] = useState(() => readStoredJson(`${prefsKey}_collapsed`, false));
  const [favorites, setFavorites] = useState(() => readStoredJson(prefsKey, {}).favorites || []);
  const [openGroups, setOpenGroups] = useState(() =>
    readStoredJson(prefsKey, {}).openGroups || {
      Favorites: true,
      Frequent: true,
      'Core Operations': true,
      'Workforce & Time': false,
      'Finance & Sales': false,
      'Reports & Admin': false,
    }
  );
  const [usageMap, setUsageMap] = useState(() => readStoredJson(usageKey, {}));

  // Re-load per-user preferences when user changes
  useEffect(() => {
    const saved = readStoredJson(prefsKey, {});
    setFavorites(Array.isArray(saved.favorites) ? saved.favorites : []);
    setOpenGroups(
      saved.openGroups || {
        Favorites: true,
        Frequent: true,
        'Core Operations': true,
        'Workforce & Time': false,
        'Finance & Sales': false,
        'Reports & Admin': false,
      }
    );
    setUsageMap(readStoredJson(usageKey, {}));
    setCollapsed(Boolean(readStoredJson(`${prefsKey}_collapsed`, false)));
  }, [prefsKey, usageKey]);

  // Persist prefs
  useEffect(() => {
    writeStoredJson(prefsKey, { favorites, openGroups });
  }, [prefsKey, favorites, openGroups]);

  useEffect(() => {
    writeStoredJson(`${prefsKey}_collapsed`, collapsed);
  }, [prefsKey, collapsed]);

  // Track frequently used modules per user
  useEffect(() => {
    const path = location.pathname;
    if (!path || path === '/' || path === '/login' || path === '/profile' || path === '/settings') return;
    setUsageMap((prev) => {
      const next = { ...prev, [path]: (prev[path] || 0) + 1 };
      writeStoredJson(usageKey, next);
      return next;
    });
  }, [location.pathname, usageKey]);

  useGetCurrentUserQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    skip: !user,
  });

  useEffect(() => {
    if (location.pathname === '/dashboard' && user && !canAccessModule('dashboard') && canAccessModule('workerDashboard')) {
      navigate('/worker-dashboard');
    }
  }, [user, location.pathname, canAccessModule, navigate]);

  const handleDrawerToggle = () => setMobileOpen((prev) => !prev);
  const handleProfileMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleProfileMenuClose = () => setAnchorEl(null);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
    handleProfileMenuClose();
  };

  const handleNavigation = useCallback(
    (path) => {
      navigate(path);
      if (isMobile) setMobileOpen(false);
    },
    [navigate, isMobile]
  );

  const toggleFavorite = useCallback((path, event) => {
    event.stopPropagation();
    setFavorites((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  }, []);

  const toggleGroup = (groupName) => {
    setOpenGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  // Grouped menu items controlled by per-user module permissions (or role defaults when not customized)
  const menuItems = useMemo(() => {
    const items = [];
    const allow = (key) => canAccessModule(key);
    const legacySandraCleaning = !user?.useCustomPermissions && user?.name === 'Sandra Chavez';

    // Core Operations
    if (allow('workerDashboard')) {
      items.push({ text: 'My Assignments', icon: <WorkIcon fontSize="small" />, path: '/worker-dashboard', group: 'Core Operations' });
    }
    if (allow('dashboard')) {
      items.push({ text: 'Dashboard', icon: <DashboardIcon fontSize="small" />, path: '/dashboard', group: 'Core Operations' });
    }
    if (allow('generalCleaning') || legacySandraCleaning) {
      items.push({ text: 'General Cleaning', icon: <CleaningServicesIcon fontSize="small" />, path: '/general-cleaning', group: 'Core Operations' });
    }
    if (allow('managementCompanies')) {
      items.push({ text: 'Management Co.', icon: <BusinessIcon fontSize="small" />, path: '/management-companies', group: 'Core Operations' });
    }
    if (allow('buildings')) {
      items.push({ text: 'Buildings', icon: <BusinessIcon fontSize="small" />, path: '/buildings', group: 'Core Operations' });
    }
    if (allow('workOrders')) {
      items.push({ text: 'Work Orders', icon: <AssignmentIcon fontSize="small" />, path: '/work-orders', group: 'Core Operations' });
      items.push({ text: 'Work Progress', icon: <WorkIcon fontSize="small" />, path: '/work-orders/progress', group: 'Core Operations' });
    }
    if (allow('schedule')) {
      items.push({ text: 'Schedule', icon: <ScheduleIcon fontSize="small" />, path: '/schedule', group: 'Core Operations' });
    }
    if (allow('notes')) {
      items.push({ text: 'Notes', icon: <NoteIcon fontSize="small" />, path: '/notes', group: 'Core Operations' });
    }
    if (allow('reminders')) {
      items.push({ text: 'Reminders', icon: <ReminderIcon fontSize="small" />, path: '/reminders', group: 'Core Operations' });
    }
    if (allow('calls')) {
      items.push({ text: 'Calls', icon: <CallIcon fontSize="small" />, path: '/calls', group: 'Core Operations' });
    }
    if (allow('purchases')) {
      items.push({ text: 'Purchases & Materials', icon: <CartIcon fontSize="small" />, path: '/purchases', group: 'Core Operations' });
    }
    if (allow('apartmentSearch')) {
      items.push({ text: 'Apartment Search', icon: <SearchIcon fontSize="small" />, path: '/apartment-search', group: 'Core Operations' });
    }

    // Workforce & Time
    if (allow('myResume')) {
      items.push({ text: 'My Resume', icon: <PersonIcon fontSize="small" />, path: '/my-resume', group: 'Workforce & Time' });
    }
    if (allow('myPayStubs')) {
      items.push({ text: 'My Pay Stubs', icon: <DescriptionIcon fontSize="small" />, path: '/my-pay-stubs', group: 'Workforce & Time' });
    }
    if (allow('workers')) {
      items.push({ text: 'Workers', icon: <PeopleIcon fontSize="small" />, path: '/workers', group: 'Workforce & Time' });
    }
    if (allow('workerSchedules')) {
      items.push({ text: 'Worker Schedules', icon: <ScheduleIcon fontSize="small" />, path: '/worker-schedules', group: 'Workforce & Time' });
    }
    if (allow('myTimeLogs')) {
      items.push({ text: 'My Time Logs', icon: <TimeIcon fontSize="small" />, path: '/my-time-logs', group: 'Workforce & Time' });
    }
    if (allow('timeManagement')) {
      items.push({ text: 'Time Management', icon: <TimeIcon fontSize="small" />, path: '/time-tracking-management', group: 'Workforce & Time' });
    }
    if (allow('allTimeLogs')) {
      items.push({ text: 'All Time Logs', icon: <PeopleIcon fontSize="small" />, path: '/time-logs', group: 'Workforce & Time' });
    }
    if (allow('workLogs')) {
      items.push({ text: 'Work Logs', icon: <WorkLogIcon fontSize="small" />, path: '/admin-work-logs', group: 'Workforce & Time' });
    }
    if (allow('workerManagement')) {
      items.push({ text: 'Worker Management', icon: <PeopleIcon fontSize="small" />, path: '/admin-worker-management', group: 'Workforce & Time' });
    }
    if (allow('employeeProfiles')) {
      items.push({ text: 'Employee Profiles', icon: <PeopleIcon fontSize="small" />, path: '/employee-profiles', group: 'Workforce & Time' });
    }
    if (allow('staffApplications')) {
      items.push({ text: 'Applications & CVs', icon: <DescriptionIcon fontSize="small" />, path: '/staff-applications', group: 'Workforce & Time' });
    }

    // Finance & Sales
    if (allow('estimates')) {
      items.push({ text: 'Project Estimates', icon: <AssignmentIcon fontSize="small" />, path: '/estimates', group: 'Finance & Sales' });
    }
    if (allow('pendingApprovals')) {
      items.push({ text: 'Pending Approvals', icon: <ProjectApprovalIcon fontSize="small" />, path: '/projects-pending-approval', group: 'Finance & Sales' });
    }
    if (allow('workOrderApproval')) {
      items.push({ text: 'Work Order Approval', icon: <ProjectApprovalIcon fontSize="small" />, path: '/work-order-approval', group: 'Finance & Sales' });
    }
    if (allow('invoices')) {
      items.push({ text: 'Invoices', icon: <ReceiptIcon fontSize="small" />, path: '/invoices', group: 'Finance & Sales' });
    }
    if (allow('pricing')) {
      items.push({ text: 'Customer Pricing', icon: <PricingIcon fontSize="small" />, path: '/pricing', group: 'Finance & Sales' });
    }
    if (allow('vendors')) {
      items.push({ text: 'Vendors', icon: <VendorIcon fontSize="small" />, path: '/vendors', group: 'Finance & Sales' });
    }
    if (allow('checks')) {
      items.push({ text: 'Checks', icon: <BankIcon fontSize="small" />, path: '/checks', group: 'Finance & Sales' });
    }
    if (allow('payStubs')) {
      items.push({ text: 'Pay Stubs', icon: <DescriptionIcon fontSize="small" />, path: '/pay-stubs', group: 'Finance & Sales' });
    }

    // Reports & Admin
    if (allow('payrollReport')) {
      items.push({ text: 'Payroll Report', icon: <AssessmentIcon fontSize="small" />, path: '/reports/payroll', group: 'Reports & Admin' });
    }
    if (allow('hoursControl')) {
      items.push({ text: 'Hours Control', icon: <TimeIcon fontSize="small" />, path: '/reports/hours-control', group: 'Reports & Admin' });
    }
    if (allow('dailyScheduleReport')) {
      items.push({ text: 'Daily Schedule', icon: <AssessmentIcon fontSize="small" />, path: '/reports/daily-schedule', group: 'Reports & Admin' });
    }
    if (allow('workContacts')) {
      items.push({ text: 'Work Contacts', icon: <PeopleIcon fontSize="small" />, path: '/work-contacts', group: 'Reports & Admin' });
    }
    if (allow('userManagement')) {
      items.push({ text: 'User Management', icon: <PeopleIcon fontSize="small" />, path: '/user-management', group: 'Reports & Admin' });
    }
    if (allow('buildingActivities')) {
      items.push({ text: 'Building Activities', icon: <EventNoteIcon fontSize="small" />, path: '/building-activities', group: 'Reports & Admin' });
    }
    if (allow('setup')) {
      items.push({ text: 'Setup', icon: <SettingsIcon fontSize="small" />, path: '/setup', group: 'Reports & Admin' });
    }
    if (allow('skills')) {
      items.push({ text: 'Skills Management', icon: <WorkIcon fontSize="small" />, path: '/settings/skills', group: 'Reports & Admin' });
    }
    if (isSuperuser) {
      items.push({ text: 'Activity Log', icon: <AssessmentIcon fontSize="small" />, path: '/activity-log', group: 'Reports & Admin' });
    }

    return items;
  }, [user, isSuperuser, canAccessModule]);

  // Auto-open the group containing the active route
  useEffect(() => {
    const activeItem = menuItems.find((item) => item.path === location.pathname);
    if (activeItem?.group && !openGroups[activeItem.group]) {
      setOpenGroups((prev) => ({ ...prev, [activeItem.group]: true }));
    }
  }, [location.pathname, menuItems]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeDrawerWidth = isMobile ? 280 : collapsed ? COLLAPSED_DRAWER_WIDTH : EXPANDED_DRAWER_WIDTH;

  const filteredItems = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return menuItems;
    return menuItems.filter((item) => item.text.toLowerCase().includes(q) || item.group.toLowerCase().includes(q));
  }, [menuItems, navSearch]);

  const favoriteItems = useMemo(
    () => menuItems.filter((item) => favorites.includes(item.path)),
    [menuItems, favorites]
  );

  const frequentItems = useMemo(() => {
    return menuItems
      .filter((item) => !favorites.includes(item.path) && (usageMap[item.path] || 0) > 0)
      .sort((a, b) => (usageMap[b.path] || 0) - (usageMap[a.path] || 0))
      .slice(0, 4);
  }, [menuItems, favorites, usageMap]);

  const groupedSections = useMemo(() => {
    return GROUP_ORDER.map((groupName) => ({
      name: groupName,
      items: filteredItems.filter((item) => item.group === groupName),
    })).filter((section) => section.items.length > 0);
  }, [filteredItems]);

  const isSearching = Boolean(navSearch.trim());
  const isCompact = !isMobile && collapsed;

  const renderNavItem = (item, keyPrefix = '') => {
    const isActive = location.pathname === item.path;
    const isFav = favorites.includes(item.path);

    const button = (
      <ListItemButton
        selected={isActive}
        onClick={() => handleNavigation(item.path)}
        sx={{
          mx: 1,
          my: 0.25,
          px: isCompact ? 1.25 : 1.5,
          py: 0.75,
          borderRadius: 1.5,
          justifyContent: isCompact ? 'center' : 'flex-start',
          '&.Mui-selected': {
            bgcolor: (t) => (t.palette.mode === 'light' ? 'rgba(37, 99, 235, 0.1)' : 'rgba(96, 165, 250, 0.16)'),
            color: 'primary.main',
            '& .MuiListItemIcon-root': { color: 'primary.main' },
          },
          '& .fav-btn': { opacity: isFav ? 1 : 0, transition: 'opacity 0.15s ease' },
          '&:hover .fav-btn': { opacity: 1 },
        }}
      >
        <ListItemIcon
          sx={{
            minWidth: isCompact ? 0 : 34,
            justifyContent: 'center',
            color: isActive ? 'primary.main' : 'text.secondary',
          }}
        >
          {item.icon}
        </ListItemIcon>
        {!isCompact && (
          <>
            <ListItemText
              primary={item.text}
              primaryTypographyProps={{
                fontSize: '0.86rem',
                fontWeight: isActive ? 600 : 500,
                lineHeight: 1.25,
                whiteSpace: 'normal',
                wordBreak: 'break-word',
              }}
            />
            <IconButton
              className="fav-btn"
              size="small"
              onClick={(e) => toggleFavorite(item.path, e)}
              aria-label={isFav ? `Remove ${item.text} from favorites` : `Pin ${item.text} to favorites`}
              sx={{
                p: 0.4,
                minWidth: 26,
                minHeight: 26,
                color: isFav ? '#f59e0b' : 'text.disabled',
                '&:hover': { color: '#f59e0b' },
              }}
            >
              {isFav ? <StarIcon sx={{ fontSize: 16 }} /> : <StarBorderIcon sx={{ fontSize: 16 }} />}
            </IconButton>
          </>
        )}
      </ListItemButton>
    );

    return (
      <ListItem key={`${keyPrefix}${item.path}`} disablePadding sx={{ display: 'block' }}>
        {isCompact ? (
          <Tooltip title={item.text} placement="right" arrow>
            {button}
          </Tooltip>
        ) : (
          button
        )}
      </ListItem>
    );
  };

  const renderSectionHeader = (label, icon = null, count = 0) => {
    if (isCompact) return <Divider sx={{ my: 0.75, mx: 1.5 }} />;
    const isOpen = isSearching || openGroups[label] !== false;
    return (
      <ListItemButton
        onClick={() => toggleGroup(label)}
        sx={{
          px: 2,
          py: 0.6,
          mt: 0.5,
          minHeight: 30,
          '&:hover': { bgcolor: 'transparent' },
        }}
      >
        {icon && <Box sx={{ mr: 0.75, display: 'flex', alignItems: 'center' }}>{icon}</Box>}
        <Typography
          variant="caption"
          sx={{
            flexGrow: 1,
            fontWeight: 700,
            fontSize: '0.7rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'text.secondary',
          }}
        >
          {label} {count > 0 ? `(${count})` : ''}
        </Typography>
        {isOpen ? (
          <ExpandLessIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
        ) : (
          <ExpandMoreIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
        )}
      </ListItemButton>
    );
  };

  const drawerBody = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Brand Header + Collapse Toggle */}
      <Toolbar
        sx={{
          minHeight: { xs: 56, sm: 64 },
          px: isCompact ? 1 : 2,
          justifyContent: isCompact ? 'center' : 'space-between',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        {!isCompact && (
          <Box sx={{ overflow: 'hidden', pr: 0.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.15, color: 'text.primary' }}>
              Construction Tracker
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem' }}>
              DSJ Construction & Services
            </Typography>
          </Box>
        )}
        {!isMobile && (
          <Tooltip title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <IconButton
              size="small"
              onClick={() => setCollapsed((prev) => !prev)}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                minWidth: 30,
                minHeight: 30,
                p: 0.5,
              }}
            >
              {isCompact ? <ChevronRightIcon fontSize="small" /> : <ChevronLeftIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        )}
      </Toolbar>

      {/* Search Box (Expanded mode only) */}
      {!isCompact && (
        <Box sx={{ px: 1.5, pt: 1.5, pb: 0.75 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Find module..."
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
                </InputAdornment>
              ),
              endAdornment: navSearch ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setNavSearch('')} sx={{ p: 0.25, minWidth: 24, minHeight: 24 }}>
                    <ClearIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5,
                bgcolor: 'background.default',
                fontSize: '0.85rem',
              },
              '& .MuiInputBase-input': { py: 0.85 },
            }}
          />
        </Box>
      )}

      {/* Scrollable Navigation Sections with slim scrollbar */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          py: 0.5,
          '&::-webkit-scrollbar': { width: 6 },
          '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: (t) => (t.palette.mode === 'light' ? 'rgba(100,116,139,0.28)' : 'rgba(148,163,184,0.25)'),
            borderRadius: 3,
          },
          '&::-webkit-scrollbar-thumb:hover': {
            bgcolor: (t) => (t.palette.mode === 'light' ? 'rgba(100,116,139,0.45)' : 'rgba(148,163,184,0.45)'),
          },
        }}
      >
        {/* Pinned Favorites */}
        {!isSearching && favoriteItems.length > 0 && (
          <Box sx={{ mb: 0.5 }}>
            {renderSectionHeader('Favorites', <StarIcon sx={{ fontSize: 14, color: '#f59e0b' }} />, favoriteItems.length)}
            <Collapse in={isCompact || openGroups.Favorites !== false} timeout="auto" unmountOnExit>
              <List disablePadding>
                {favoriteItems.map((item) => renderNavItem(item, 'fav-'))}
              </List>
            </Collapse>
          </Box>
        )}

        {/* Frequently Used (Auto-tracked) */}
        {!isSearching && frequentItems.length > 0 && (
          <Box sx={{ mb: 0.5 }}>
            {renderSectionHeader('Frequent', <HistoryIcon sx={{ fontSize: 14, color: 'primary.main' }} />, frequentItems.length)}
            <Collapse in={isCompact || openGroups.Frequent !== false} timeout="auto" unmountOnExit>
              <List disablePadding>
                {frequentItems.map((item) => renderNavItem(item, 'freq-'))}
              </List>
            </Collapse>
          </Box>
        )}

        {/* Grouped Modules */}
        {groupedSections.map((section) => (
          <Box key={section.name} sx={{ mb: 0.5 }}>
            {renderSectionHeader(section.name, null, section.items.length)}
            <Collapse in={isCompact || isSearching || openGroups[section.name] !== false} timeout="auto" unmountOnExit>
              <List disablePadding>
                {section.items.map((item) => renderNavItem(item))}
              </List>
            </Collapse>
          </Box>
        ))}

        {isSearching && groupedSections.length === 0 && (
          <Typography variant="caption" color="text.secondary" align="center" display="block" sx={{ py: 3, px: 2 }}>
            No modules match &ldquo;{navSearch}&rdquo;
          </Typography>
        )}
      </Box>

      {/* Sticky Footer: Profile, Settings, Logout */}
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', py: 0.75, bgcolor: 'background.paper' }}>
        <List disablePadding dense>
          {renderNavItem({ text: 'Profile', icon: <PersonIcon fontSize="small" />, path: '/profile' }, 'foot-')}
          {renderNavItem({ text: 'Settings', icon: <SettingsIcon fontSize="small" />, path: '/settings' }, 'foot-')}
        </List>
        <Box sx={{ px: 1.5, pt: 0.5 }}>
          {isCompact ? (
            <Tooltip title="Logout" placement="right">
              <IconButton color="error" onClick={handleLogout} sx={{ width: '100%', borderRadius: 1.5 }}>
                <LogoutIconDrawer fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            <Button
              fullWidth
              variant="outlined"
              color="error"
              size="small"
              startIcon={<LogoutIconDrawer />}
              onClick={handleLogout}
              sx={{ justifyContent: 'flex-start', py: 0.75 }}
            >
              Logout
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${activeDrawerWidth}px)` },
          ml: { md: `${activeDrawerWidth}px` },
          height: { xs: 56, sm: 64 },
          zIndex: theme.zIndex.drawer + 1,
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: 200,
          }),
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1, sm: 2 } }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: { xs: 1, sm: 2 }, display: { md: 'none' }, p: 1 }}
          >
            <MenuIcon sx={{ fontSize: { xs: 24, sm: 28 } }} />
          </IconButton>

          <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, minWidth: 0 }}>
            <Typography
              variant="h6"
              noWrap
              component="div"
              sx={{
                display: { xs: 'none', sm: 'block' },
                fontSize: { xs: '1rem', sm: '1.15rem' },
                fontWeight: 600,
              }}
            >
              {isWorker ? 'Worker Dashboard' : 'Construction Management'}
            </Typography>
            {!isWorker && !isNotesOnly && (
              <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                <BuildingSelector />
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1, md: 1.5 } }}>
            {!isWorker && !isNotesOnly && (
              <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                <ClockInOut />
              </Box>
            )}
            <NotificationComponent />
            <IconButton
              size={isMobile ? 'small' : 'medium'}
              edge="end"
              aria-label="account of current user"
              aria-haspopup="true"
              onClick={handleProfileMenuOpen}
              color="inherit"
              sx={{ p: { xs: 0.5, sm: 0.75 } }}
            >
              <Avatar
                sx={{
                  width: { xs: 28, sm: 32 },
                  height: { xs: 28, sm: 32 },
                  bgcolor: 'secondary.main',
                  fontSize: { xs: '0.8rem', sm: '0.9rem' },
                }}
              >
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </Avatar>
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        sx={{
          width: { md: activeDrawerWidth },
          flexShrink: { md: 0 },
          transition: theme.transitions.create('width', {
            easing: theme.transitions.easing.sharp,
            duration: 200,
          }),
        }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: 280 },
          }}
        >
          {drawerBody}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: activeDrawerWidth,
              overflowX: 'hidden',
              borderRight: '1px solid',
              borderColor: 'divider',
              transition: theme.transitions.create('width', {
                easing: theme.transitions.easing.sharp,
                duration: 200,
              }),
            },
          }}
          open
        >
          {drawerBody}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          p: { xs: 1.5, sm: 2, md: 3 },
          width: { md: `calc(100% - ${activeDrawerWidth}px)` },
          mt: { xs: '56px', sm: '64px' },
          mb: { xs: 7, md: 0 },
          transition: theme.transitions.create('width', {
            easing: theme.transitions.easing.sharp,
            duration: 200,
          }),
        }}
      >
        <Outlet />
      </Box>

      <MobileNavigation />

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleProfileMenuClose}
        onClick={handleProfileMenuClose}
      >
        <MenuItem onClick={() => handleNavigation('/profile')}>
          <PersonIcon sx={{ mr: 1 }} fontSize="small" />
          Profile
        </MenuItem>
        <MenuItem onClick={() => handleNavigation('/settings')}>
          <SettingsIcon sx={{ mr: 1 }} fontSize="small" />
          Settings
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
          <LogoutIcon sx={{ mr: 1 }} fontSize="small" />
          Logout
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default DashboardLayout;
