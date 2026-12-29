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
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'react-toastify';
import { useNotifications } from '../../contexts/NotificationContext';
import { selectCurrentUser } from '../../features/auth/authSlice';
import { useGetDueFollowUpsQuery } from '../../features/calls/callsApiSlice';

const formatCallbackDate = (dateVal) => {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

const NotificationComponent = () => {
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const canSeeCalls = Boolean(currentUser && !['worker', 'notes_only'].includes(currentUser.role));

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

  // Poll due/upcoming call follow-ups every 5 minutes (e.g., Feb 2/3 reminder for Feb 4 callback)
  const { data: followUpsData } = useGetDueFollowUpsQuery(undefined, {
    skip: !canSeeCalls,
    pollingInterval: 5 * 60 * 1000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    const followUps = followUpsData?.data?.followUps || [];
    if (!followUps.length) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    followUps.forEach((call) => {
      const meta = call.followUpMeta || {};
      const notifId = `call-followup-${call._id}-${todayKey}`;
      const clientName = call.isProspect
        ? (call.prospect?.companyName || 'Prospect')
        : (call.building?.name || 'Client');
      const contactPart = call.contactName ? ` (${call.contactName})` : '';
      const dateLabel = formatCallbackDate(call.nextAction?.date);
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
        icon = 'phone';
      } else if (days > 1) {
        title = `Call Follow-Up in ${days} Days`;
        icon = 'phone';
      }

      const noteSnippet = call.nextAction?.note ? ` — "${call.nextAction.note}"` : '';
      const message = `Follow up with ${clientName}${contactPart} on ${dateLabel}${noteSnippet}`;

      addNotification({
        id: notifId,
        title,
        message,
        icon,
        link: '/calls',
        category: 'call_followup',
      });

      // Show a single toast alert per session per follow-up per day
      try {
        const toastKey = `ct_toasted_${notifId}`;
        if (!sessionStorage.getItem(toastKey)) {
          sessionStorage.setItem(toastKey, '1');
          toast.info(`${title}: ${clientName}${contactPart}`, { autoClose: 7000 });
        }
      } catch (e) {
        // ignore storage restrictions
      }
    });
  }, [followUpsData, addNotification]);

  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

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
      case 'info':
        return <InfoIcon color="info" />;
      case 'success':
        return <CheckCircleIcon color="success" />;
      case 'warning':
        return <WarningIcon color="warning" />;
      case 'error':
        return <ErrorIcon color="error" />;
      case 'phone':
        return <PhoneCallbackIcon color="primary" />;
      default:
        return <InfoIcon color="info" />;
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
            width: 340,
            maxHeight: 440,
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
                backgroundColor: notification.read ? 'inherit' : 'rgba(25, 118, 210, 0.06)',
                py: 1,
                px: 2,
                whiteSpace: 'normal',
                alignItems: 'flex-start',
              }}
            >
              <ListItemIcon sx={{ mt: 0.5 }}>
                {getIcon(notification.icon)}
              </ListItemIcon>
              <ListItemText
                primary={
                  <Typography variant="subtitle2">
                    {notification.title}
                  </Typography>
                }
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
              <IconButton
                size="small"
                onClick={(e) => handleRemove(notification.id, e)}
                sx={{ ml: 0.5 }}
              >
                <DeleteSweepIcon fontSize="small" />
              </IconButton>
            </MenuItem>
          ))
        )}

        <Divider />

        <Box sx={{ p: 1, display: 'flex', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button size="small" onClick={() => simulateNotification('info')} sx={{ mx: 0.5 }}>
            Test Info
          </Button>
          <Button size="small" onClick={() => simulateNotification('warning')} sx={{ mx: 0.5 }}>
            Test Warning
          </Button>
          {canSeeCalls && (
            <Button
              size="small"
              onClick={() => {
                handleClose();
                navigate('/calls');
              }}
              sx={{ mx: 0.5 }}
            >
              View Calls
            </Button>
          )}
        </Box>
      </Menu>
    </>
  );
};

export default NotificationComponent;