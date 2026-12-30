import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material';
import NotificationsIcon from '@mui/icons-material/Notifications';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import InfoIcon from '@mui/icons-material/Info';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import ErrorIcon from '@mui/icons-material/Error';
import PhoneCallbackIcon from '@mui/icons-material/PhoneCallback';
import CleaningServicesIcon from '@mui/icons-material/CleaningServices';
import FlagIcon from '@mui/icons-material/Flag';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'react-toastify';
import { useNotifications } from '../../contexts/NotificationContext';
import { selectCurrentUser } from '../../features/auth/authSlice';
import { useGetDueFollowUpsQuery } from '../../features/calls/callsApiSlice';
import { useGetPendingNoteAlertsQuery } from '../../features/notes/notesApiSlice';
import { useGetPendingCleaningAlertsQuery } from '../../features/cleaning/cleaningJobsApiSlice';

const formatUtcDate = (dateVal) => {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

const NotificationComponent = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const canSeeCalls = Boolean(currentUser && !['worker', 'notes_only'].includes(currentUser.role));
  const canSeeCleaning = Boolean(currentUser && !['notes_only'].includes(currentUser.role));
  const canSeeNotes = Boolean(currentUser);

  const {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAllNotifications,
    simulateNotification,
  } = useNotifications();

  // 1) Call follow-up reminders
  const { data: followUpsData } = useGetDueFollowUpsQuery(undefined, {
    skip: !canSeeCalls,
    pollingInterval: 5 * 60 * 1000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  // 2) Notes flagged with pending tasks / touch-ups (Red Alerts)
  const { data: pendingNotesData } = useGetPendingNoteAlertsQuery(undefined, {
    skip: !canSeeNotes,
    pollingInterval: 5 * 60 * 1000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  // 3) Cleaning records with unresolved tasks / return visits (Red Alerts)
  const { data: pendingCleaningData } = useGetPendingCleaningAlertsQuery(undefined, {
    skip: !canSeeCleaning,
    pollingInterval: 5 * 60 * 1000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10);

    // Push Call follow-up reminders
    const followUps = followUpsData?.data?.followUps || [];
    followUps.forEach((call) => {
      const meta = call.followUpMeta || {};
      const notifId = `call-followup-${call._id}-${todayKey}`;
      const clientName = call.isProspect
        ? (call.prospect?.companyName || 'Prospect')
        : (call.building?.name || 'Client');
      const contactPart = call.contactName ? ` (${call.contactName})` : '';
      const dateLabel = formatUtcDate(call.nextAction?.date);
      const days = meta.daysUntilCallback;

      let title = 'Call Follow-Up Reminder';
      let icon = 'phone';
      if (meta.urgency === 'overdue') {
        title = `Overdue Call Follow-Up (${Math.abs(days)}d ago)`;
        icon = 'error';
      } else if (meta.urgency === 'due_today') {
        title = 'Call Follow-Up Due Today';
        icon = 'warning';
      } else if (days === 1) {
        title = 'Call Follow-Up Tomorrow';
      } else if (days > 1) {
        title = `Call Follow-Up in ${days} Days`;
      }

      const noteSnippet = call.nextAction?.note ? ` — "${call.nextAction.note}"` : '';
      addNotification({
        id: notifId,
        title,
        message: `Follow up with ${clientName}${contactPart} on ${dateLabel}${noteSnippet}`,
        icon,
        link: '/calls',
        category: 'call_followup',
      });

      try {
        const toastKey = `ct_toasted_${notifId}`;
        if (!sessionStorage.getItem(toastKey)) {
          sessionStorage.setItem(toastKey, '1');
          toast.info(`${title}: ${clientName}${contactPart}`, { autoClose: 6000 });
        }
      } catch (e) { /* ignore */ }
    });
  }, [followUpsData, addNotification]);

  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const notes = pendingNotesData?.data?.notes || [];
    notes.forEach((note) => {
      const openTasks = (note.pendingTasks || []).filter(t => t.status !== 'completed');
      const notifId = `note-pending-${note._id}-${todayKey}`;
      const buildingName = note.building?.name || 'Building';
      const datePart = note.pendingFollowUpDate ? ` (Target: ${formatUtcDate(note.pendingFollowUpDate)})` : '';
      const reasonPart = openTasks[0]?.text || note.pendingReason || note.title;
      addNotification({
        id: notifId,
        title: `Pending Task Alert — ${buildingName}`,
        message: `${note.title}${datePart}: ${reasonPart}`,
        icon: 'flag',
        link: '/notes',
        category: 'note_pending',
      });
    });
  }, [pendingNotesData, addNotification]);

  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const alerts = pendingCleaningData?.data?.alerts || [];
    alerts.forEach((job) => {
      const notifId = `cleaning-pending-${job._id}-${todayKey}`;
      const buildingName = job.building?.name || 'Property';
      const unitPart = job.unit ? ` / Unit ${job.unit}` : '';
      const pendingRv = (job.returnVisits || []).find(rv => rv.status !== 'completed');
      const pendingChecklistCount = (job.checklist || []).filter(i => i.isPending).length;
      const detail = pendingRv
        ? `Return visit (${pendingRv.reason.replace('_', ' ')})${pendingRv.scheduledDate ? ` scheduled ${formatUtcDate(pendingRv.scheduledDate)}` : ''}`
        : pendingChecklistCount > 0
          ? `${pendingChecklistCount} checklist item(s) still pending`
          : (job.pendingItems || 'Pending items remain');

      addNotification({
        id: notifId,
        title: `Cleaning Alert (Open): ${buildingName}${unitPart}`,
        message: `${job.serviceNumber ? `[${job.serviceNumber}] ` : ''}${detail}`,
        icon: 'cleaning',
        link: '/general-cleaning',
        category: 'cleaning_pending',
      });
    });
  }, [pendingCleaningData, addNotification]);

  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const handleClick = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const handleNotificationClick = (notification) => {
    markAsRead(notification.id);
    if (notification.link) {
      handleClose();
      navigate(notification.link);
    }
  };

  const handleRemove = (id, event) => {
    event.stopPropagation();
    removeNotification(id);
  };

  const getIcon = (icon) => {
    switch (icon) {
      case 'info': return <InfoIcon color="info" />;
      case 'success': return <CheckCircleIcon color="success" />;
      case 'warning': return <WarningIcon color="warning" />;
      case 'error': return <ErrorIcon color="error" />;
      case 'phone': return <PhoneCallbackIcon color="primary" />;
      case 'flag': return <FlagIcon color="error" />;
      case 'cleaning': return <CleaningServicesIcon color="error" />;
      default: return <InfoIcon color="info" />;
    }
  };

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton
          onClick={handleClick}
          size="large"
          aria-controls={open ? 'notifications-menu' : undefined}
          aria-haspopup="true"
          aria-expanded={open ? 'true' : undefined}
          color="inherit"
        >
          <Badge badgeContent={unreadCount} color="error">
            <NotificationsIcon />
          </Badge>
        </IconButton>
      </Tooltip>

      <Menu
        id="notifications-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        PaperProps={{
          elevation: 0,
          sx: {
            overflow: 'auto',
            filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
            mt: 1.5,
            width: 360,
            maxHeight: 460,
          },
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">Notifications</Typography>
          <Box>
            <Tooltip title="Mark all as read">
              <span>
                <IconButton size="small" onClick={markAllAsRead} disabled={unreadCount === 0}>
                  <MarkEmailReadIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Clear all">
              <span>
                <IconButton size="small" onClick={clearAllNotifications} disabled={notifications.length === 0}>
                  <DeleteSweepIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        </Box>

        <Divider />

        {notifications.length === 0 ? (
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <Typography color="text.secondary">No notifications</Typography>
          </Box>
        ) : (
          notifications.map((notification) => (
            <MenuItem
              key={notification.id}
              onClick={() => handleNotificationClick(notification)}
              sx={{
                backgroundColor: notification.read
                  ? 'inherit'
                  : (notification.icon === 'flag' || notification.icon === 'cleaning' || notification.icon === 'error'
                      ? 'rgba(211, 47, 47, 0.08)'
                      : 'rgba(25, 118, 210, 0.06)'),
                py: 1,
                px: 2,
                whiteSpace: 'normal',
                alignItems: 'flex-start',
              }}
            >
              <ListItemIcon sx={{ mt: 0.5 }}>{getIcon(notification.icon)}</ListItemIcon>
              <ListItemText
                primary={<Typography variant="subtitle2">{notification.title}</Typography>}
                secondary={
                  <>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        mb: 0.5,
                      }}
                    >
                      {notification.message}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDistanceToNow(new Date(notification.timestamp), { addSuffix: true })}
                    </Typography>
                  </>
                }
              />
              <IconButton size="small" onClick={(e) => handleRemove(notification.id, e)} sx={{ ml: 0.5 }}>
                <DeleteSweepIcon fontSize="small" />
              </IconButton>
            </MenuItem>
          ))
        )}

        <Divider />

        <Box sx={{ p: 1, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 0.5 }}>
          {canSeeCalls && (
            <Button size="small" onClick={() => { handleClose(); navigate('/calls'); }}>
              Calls
            </Button>
          )}
          {canSeeCleaning && (
            <Button size="small" onClick={() => { handleClose(); navigate('/general-cleaning'); }}>
              Cleaning
            </Button>
          )}
          <Button size="small" onClick={() => { handleClose(); navigate('/notes'); }}>
            Notes
          </Button>
          <Button size="small" onClick={() => simulateNotification('warning')}>
            Test
          </Button>
        </Box>
      </Menu>
    </>
  );
};

export default NotificationComponent;