import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Chip,
  Grid,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Fab,
  CircularProgress,
  Alert,
  Autocomplete,
  Radio,
  RadioGroup,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Note as NoteIcon,
  Business as BuildingIcon,
  CheckCircle as CheckCircleIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Flag as FlagIcon,
} from '@mui/icons-material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format, startOfWeek, endOfWeek, isWithinInterval, isSameDay, addWeeks, subWeeks } from 'date-fns';
import { useBuildingContext } from '../../contexts/BuildingContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useAuth } from '../../hooks/useAuth';
import { 
  useGetNotesQuery,
  useCreateNoteMutation,
  useUpdateNoteMutation,
  useUpdateNotePendingTaskMutation,
  useDeleteNoteMutation
} from '../../features/notes/notesApiSlice';
import { toast } from 'react-toastify';

const defaultApiBaseUrl = 'https://construction-tracker-webapp.onrender.com/api/v1';
const getStaticBaseUrl = () => {
  const raw = (process.env.REACT_APP_API_URL || defaultApiBaseUrl).trim().replace(/\/+$/, '');
  return raw.replace(/\/api\/v1$/i, '');
};

const normalizeAttachmentUrl = (attachmentUrlOrFilename) => {
  if (!attachmentUrlOrFilename) return '';
  const raw = String(attachmentUrlOrFilename).trim();
  if (!raw) return '';

  if (/^https?:\/\//i.test(raw)) return raw;

  const staticBase = getStaticBaseUrl();

  if (raw.startsWith('/uploads/')) return `${staticBase}${raw}`;

  const filename = raw.replace(/^.*[/\\]/, '').replace(/^uploads[/\\]photos[/\\]/i, '');
  return `${staticBase}/uploads/photos/${filename}`;
};

const NotesSheet = () => {
  const { selectedBuilding, buildings } = useBuildingContext();
  const { addNotification } = useNotifications();
  const { hasPermission } = useAuth();
  const { user } = useAuth();
  const [updateNotePendingTask, { isLoading: isUpdatingPending }] = useUpdateNotePendingTaskMutation();
  const [onlyPendingAlerts, setOnlyPendingAlerts] = useState(false);
  const [pendingDialogNote, setPendingDialogNote] = useState(null);
  const [pendingTaskForm, setPendingTaskForm] = useState({
    reason: 'touch_up',
    text: '',
    scheduledDate: null,
  });
  const [notes, setNotes] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState('');
  const [editingNote, setEditingNote] = useState(null);
  const [filterBuilding, setFilterBuilding] = useState('');
  const [filterWeekDate, setFilterWeekDate] = useState(new Date());
  const [filterDay, setFilterDay] = useState(null);
  const [showProcessed, setShowProcessed] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    type: 'Building Visit',
    building: '',
    visitDate: new Date(),
    estimateAmount: '',
    priority: 'medium',
    color: 'default',
    estimateStatus: 'not_applicable',
    workers: [],
    workersText: '',
    attachments: [],
  });

  const uploadNotePhotos = async (files) => {
    const uploaded = [];

    const apiBase = (process.env.REACT_APP_API_URL || defaultApiBaseUrl).trim().replace(/\/+$/, '');
    const token = localStorage.getItem('token');

    for (const file of files) {
      const form = new FormData();
      form.append('photo', file);

      const res = await fetch(`${apiBase}/uploads/note-photo`, {
        method: 'POST',
        body: form,
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || 'Failed to upload photo');
      }

      const attachment = json?.data?.attachment;
      if (attachment?.url) {
        uploaded.push(attachment);
      }
    }

    return uploaded;
  };

  const handleAddAttachments = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    try {
      const uploaded = await uploadNotePhotos(files);
      setFormData((prev) => ({
        ...prev,
        attachments: [...(prev.attachments || []), ...uploaded],
      }));
      toast.success('Photos uploaded');
    } catch (e) {
      toast.error(e?.message || 'Failed to upload photos');
    }
  };

  const handleRemoveAttachment = (filename) => {
    setFormData((prev) => ({
      ...prev,
      attachments: (prev.attachments || []).filter((a) => a.filename !== filename),
    }));
  };

  const noteTypesSuggestions = [
    'Building Visit',
    'Estimate',
    'Inspection',
    'Meeting',
    'Building Service',
    'General Note'
  ];

  const colors = [
    { value: 'default', label: 'Default (Gray)', color: '#9e9e9e' },
    { value: 'red', label: 'Urgent (Red)', color: '#f44336' },
    { value: 'orange', label: 'High Priority (Orange)', color: '#ff9800' },
    { value: 'yellow', label: 'Medium Priority (Yellow)', color: '#ffeb3b' },
    { value: 'green', label: 'Low Priority (Green)', color: '#4caf50' },
    { value: 'blue', label: 'Info (Blue)', color: '#2196f3' },
    { value: 'purple', label: 'Review (Purple)', color: '#9c27b0' },
    { value: 'pink', label: 'Follow-up (Pink)', color: '#e91e63' },
  ];

  const estimateStatuses = [
    { value: 'not_applicable', label: 'Not Applicable' },
    { value: 'pending', label: 'Pending Response' },
    { value: 'accepted', label: 'Accepted' },
    { value: 'rejected', label: 'Rejected' },
  ];

  const priorities = [
    { value: 'low', label: 'Low', color: 'success' },
    { value: 'medium', label: 'Medium', color: 'warning' },
    { value: 'high', label: 'High', color: 'error' },
  ];

  // Fetch all notes and let the client-side filters handle display
  const { data: notesData, isLoading, isError, refetch } = useGetNotesQuery();
  const [createNote, { isLoading: isCreating }] = useCreateNoteMutation();
  const [updateNote, { isLoading: isUpdating }] = useUpdateNoteMutation();
  const [deleteNote, { isLoading: isDeleting }] = useDeleteNoteMutation();

  useEffect(() => {
    console.log('Notes Debug: Raw API response:', notesData);
    if (notesData) {
      let notesArray = [];
      if (Array.isArray(notesData)) {
        notesArray = notesData;
      } else if (notesData.data?.notes) {
        notesArray = notesData.data.notes;
      } else if (notesData.notes) {
        notesArray = notesData.notes;
      } else if (notesData.data && Array.isArray(notesData.data)) {
        notesArray = notesData.data;
      }

      console.log('Notes Debug: Extracted notes array:', notesArray);
      setNotes(notesArray);
    }
  }, [notesData]);

  useEffect(() => {
    // Sync filter with globally selected building for consistency
    if (user?.role === 'notes_only') {
      setFilterBuilding('');
      return;
    }

    if (selectedBuilding?._id) {
      setFilterBuilding(selectedBuilding._id);
    } else {
      setFilterBuilding('');
    }
  }, [selectedBuilding?._id, user?.role, user?.assignedBuilding, user?.assignedBuildings]);

  const currentWeekRange = useMemo(() => {
    const start = startOfWeek(filterWeekDate, { weekStartsOn: 1 });
    start.setHours(0, 0, 0, 0);
    const end = endOfWeek(filterWeekDate, { weekStartsOn: 1 });
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [filterWeekDate]);

  const weekLabel = useMemo(() => {
    return `${format(currentWeekRange.start, 'MMM dd')} - ${format(currentWeekRange.end, 'MMM dd, yyyy')}`;
  }, [currentWeekRange]);

  const isNoteRedAlert = (note) =>
    Boolean(
      note?.hasPendingTask ||
      (Array.isArray(note?.pendingTasks) && note.pendingTasks.some(t => t.status !== 'completed'))
    );

  const pendingAlertCount = useMemo(
    () => (notes || []).filter(isNoteRedAlert).length,
    [notes]
  );

  const handleOpenPendingDialog = (note) => {
    setPendingDialogNote(note);
    setPendingTaskForm({
      reason: 'touch_up',
      text: '',
      scheduledDate: null,
    });
  };

  const handleSubmitPendingTask = async () => {
    if (!pendingDialogNote) return;
    if (!pendingTaskForm.text.trim()) {
      toast.warning('Please describe the pending task or touch-up needed');
      return;
    }
    try {
      await updateNotePendingTask({
        id: pendingDialogNote._id,
        action: 'add',
        reason: pendingTaskForm.reason,
        text: pendingTaskForm.text.trim(),
        scheduledDate: pendingTaskForm.scheduledDate
          ? new Date(pendingTaskForm.scheduledDate).toISOString()
          : undefined,
      }).unwrap();

      const bName = pendingDialogNote.building?.name || 'Building';
      addNotification({
        id: `note-pending-${pendingDialogNote._id}-${Date.now()}`,
        title: `Pending Task Alert — ${bName}`,
        message: `${pendingDialogNote.title}: ${pendingTaskForm.text.trim()}`,
        icon: 'flag',
        link: '/notes',
      });
      toast.warning('Note flagged in RED with pending task alert!');
      setPendingDialogNote(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to flag pending task');
    }
  };

  const handleResolvePendingTask = async (noteId, taskId) => {
    try {
      await updateNotePendingTask({
        id: noteId,
        action: 'resolve_task',
        taskId,
      }).unwrap();
      toast.success('Pending task resolved');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to resolve task');
    }
  };

  const handleResolveAllPending = async (noteId) => {
    try {
      await updateNotePendingTask({
        id: noteId,
        action: 'resolve_all',
      }).unwrap();
      toast.success('All pending tasks cleared — note returned to normal color');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to clear pending tasks');
    }
  };

  const filteredNotes = useMemo(() => {
    const hideProcessed = !showProcessed && !filterBuilding && !selectedBuilding;

    return (notes || []).filter((note) => {
      if (onlyPendingAlerts) {
        return isNoteRedAlert(note);
      }

      const buildingId = typeof note.building === 'object' ? note.building?._id : note.building;

      if (filterBuilding && buildingId !== filterBuilding) {
        return false;
      }

      const visitDate = note.visitDate ? new Date(note.visitDate) : null;
      if (visitDate && !isWithinInterval(visitDate, { start: currentWeekRange.start, end: currentWeekRange.end })) {
        return false;
      }

      if (filterDay && visitDate && !isSameDay(visitDate, filterDay)) {
        return false;
      }

      if (hideProcessed && (note.processedToWorkOrder || note.status === 'processed')) {
        return false;
      }

      return true;
    });
  }, [notes, filterBuilding, currentWeekRange, filterDay, showProcessed, selectedBuilding, onlyPendingAlerts]);

  const buildingOptions = useMemo(() => {
    if (buildings.length) {
      return buildings;
    }
    // Fallback to any buildings present in the notes payload
    const map = new Map();
    notes.forEach((note) => {
      if (note.building && typeof note.building === 'object') {
        map.set(note.building._id, note.building);
      }
    });
    return Array.from(map.values());
  }, [buildings, notes]);

  const groupedNotes = useMemo(() => {
    const groups = new Map();

    filteredNotes.forEach((note) => {
      const buildingData = typeof note.building === 'object' ? note.building : null;
      const buildingId = buildingData?._id || note.building || 'unknown';

      if (!groups.has(buildingId)) {
        let name = 'Unknown Building';
        if (buildingData?.name) {
          name = buildingData.name;
        } else {
          const option = buildingOptions.find((b) => b._id === buildingId);
          if (option?.name) {
            name = option.name;
          }
        }

        groups.set(buildingId, { name, notes: [] });
      }

      groups.get(buildingId).notes.push(note);
    });

    return Array.from(groups.entries())
      .map(([buildingId, value]) => ({ buildingId, ...value }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredNotes, buildingOptions]);


  const handleWeekNavigation = (direction) => {
    setFilterDay(null);
    setFilterWeekDate((prev) => {
      const newDate = direction === 'prev' ? subWeeks(prev, 1) : addWeeks(prev, 1);
      return new Date(newDate);
    });
  };

  const handleOpenDialog = (note = null) => {
    if (note) {
      setEditingNote(note);
      setFormData({
        ...note,
        visitDate: note.visitDate ? new Date(note.visitDate) : new Date(),
        building: typeof note.building === 'object' ? note.building?._id : note.building || '',
        workers: note.workers || [],
        workersText: (note.workers || []).join(', '),
        color: note.color || 'default',
        estimateStatus: note.estimateStatus || 'not_applicable',
        estimateAmount: note.estimateAmount || '',
        attachments: note.attachments || [],
      });
    } else {
      setEditingNote(null);
      setFormData({
        title: '',
        content: '',
        type: 'Building Visit',
        building: selectedBuilding?._id || filterBuilding || '',
        visitDate: new Date(),
        estimateAmount: '',
        priority: 'medium',
        color: 'default',
        estimateStatus: 'not_applicable',
        workers: [],
        workersText: '',
        attachments: [],
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingNote(null);
    setFormData({
      title: '',
      content: '',
      type: 'Building Visit',
      building: '',
      visitDate: new Date(),
      estimateAmount: '',
      priority: 'medium',
      color: 'default',
      estimateStatus: 'not_applicable',
      workers: [],
      workersText: '',
      attachments: [],
    });
  };

  const handleSaveNote = async () => {
    if (!formData.content.trim()) {
      toast.error('Please enter a note');
      return;
    }

    if (!formData.building) {
      toast.error('Please select a building');
      return;
    }

    try {
      const workersArray = formData.workersText
        ? formData.workersText
            .split(',')
            .map((worker) => worker.trim())
            .filter((worker) => worker.length > 0)
        : [];

      const visitDateValue = formData.visitDate ? new Date(formData.visitDate) : null;

      const noteData = {
        title: formData.title.trim() || formData.content.trim().substring(0, 50) + (formData.content.trim().length > 50 ? '...' : ''),
        content: formData.content.trim(),
        building: formData.building,
        type: formData.type || 'General Note',
        priority: formData.priority || 'medium',
        color: formData.color || 'default',
        estimateStatus: formData.estimateStatus || 'not_applicable',
        status: 'active',
        visitDate: visitDateValue && !Number.isNaN(visitDateValue.getTime()) ? visitDateValue.toISOString() : new Date().toISOString(),
        workers: workersArray,
        estimateAmount: formData.estimateAmount || null,
        attachments: formData.attachments || [],
      };

      console.log('Saving note with data:', noteData);

      if (editingNote) {
        const updated = await updateNote({ id: editingNote._id || editingNote.id, ...noteData }).unwrap();
        const updatedNote = updated?.data?.note;
        if (updatedNote) {
          setNotes((prevNotes) =>
            (prevNotes || []).map((n) => (String(n._id || n.id) === String(updatedNote._id || updatedNote.id) ? updatedNote : n))
          );
        } else {
          setNotes((prevNotes) =>
            (prevNotes || []).map((n) =>
              String(n._id || n.id) === String(editingNote._id || editingNote.id)
                ? { ...n, ...noteData }
                : n
            )
          );
        }
        toast.success('Note updated successfully');
      } else {
        const result = await createNote(noteData).unwrap();
        console.log('Note created successfully:', result);
        // Add the new note to the local state immediately
        if (result?.data?.note) {
          setNotes(prevNotes => [result.data.note, ...prevNotes]);
        }
      }
      handleCloseDialog();
      // Force refetch to ensure UI is updated
      if (refetch) {
        refetch();
      }
    } catch (error) {
      console.error('Error saving note:', error);
      toast.error(error?.data?.message || 'Failed to save note');
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (window.confirm('Are you sure you want to delete this note?')) {
      try {
        await deleteNote(noteId);
        toast.success('Note deleted successfully');
      } catch (error) {
        console.error('Error deleting note:', error);
        toast.error('Failed to delete note');
      }
    }
  };


  const getPriorityConfig = (priority) => {
    return priorities.find(p => p.value === priority) || priorities[1];
  };

  if (!hasPermission(['create:notes', 'read:notes'])) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          You don't have permission to access notes
        </Typography>
      </Box>
    );
  }

  if (isLoading) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Alert severity="error">Failed to load notes</Alert>
      </Box>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <NoteIcon color="primary" />
            <Typography variant="h4" component="h1">
              Notes Sheet
            </Typography>
            {selectedBuilding && (
              <Chip
                icon={<BuildingIcon />}
                label={selectedBuilding.displayName || selectedBuilding.name}
                color="primary"
                variant="outlined"
              />
            )}
          </Box>
          
          {hasPermission(['create:notes']) && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenDialog()}
              disabled={user?.role === 'notes_only' ? !filterBuilding : !selectedBuilding}
            >
              Add Note
            </Button>
          )}
        </Box>

        {/* Filters */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Filter by Building</InputLabel>
                  <Select
                    value={filterBuilding}
                    label="Filter by Building"
                    onChange={(e) => setFilterBuilding(e.target.value)}
                  >
                    <MenuItem value="">All Buildings</MenuItem>
                    {buildingOptions.map((building) => (
                      <MenuItem key={building._id || building.id} value={building._id || building.id}>
                        {building.displayName || building.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} md={5}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="body2" color="text.secondary">
                    Week of
                  </Typography>
                  <IconButton size="small" onClick={() => handleWeekNavigation('prev')}>
                    <ChevronLeftIcon fontSize="small" />
                  </IconButton>
                  <Typography variant="subtitle1" fontWeight="bold">
                    {weekLabel}
                  </Typography>
                  <IconButton size="small" onClick={() => handleWeekNavigation('next')}>
                    <ChevronRightIcon fontSize="small" />
                  </IconButton>
                  <DatePicker
                    label="Jump to Week"
                    value={filterWeekDate}
                    onChange={(newValue) => {
                      if (newValue) {
                        setFilterDay(null);
                        setFilterWeekDate(newValue);
                      }
                    }}
                    slotProps={{
                      textField: {
                        size: 'small',
                        sx: { minWidth: 180 }
                      }
                    }}
                  />
                </Box>
              </Grid>

              <Grid item xs={12} md={3}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <DatePicker
                    label="Filter by Day"
                    value={filterDay}
                    onChange={(newValue) => setFilterDay(newValue)}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                      }
                    }}
                  />
                  {filterDay && (
                    <Button size="small" onClick={() => setFilterDay(null)}>
                      Clear Day
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant={showProcessed ? 'contained' : 'outlined'}
                    onClick={() => setShowProcessed(!showProcessed)}
                  >
                    {showProcessed ? 'Hide Processed' : 'Show Processed'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {!selectedBuilding && !filterBuilding && (
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              <BuildingIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                Select a Building
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Choose a building from the selector above to view and create notes for that building.
              </Typography>
            </CardContent>
          </Card>
        )}

        {filteredNotes.length === 0 && (selectedBuilding || filterBuilding) ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              <NoteIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Notes Yet
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Start documenting your visits, estimates, and inspections for this building.
              </Typography>
              {hasPermission(['create:notes']) && (
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => handleOpenDialog()}
                >
                  Create First Note
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {pendingAlertCount > 0 && (
              <Alert
                severity="error"
                icon={<FlagIcon />}
                sx={{ mb: 3 }}
                action={
                  <Button
                    color="inherit"
                    size="small"
                    variant="outlined"
                    onClick={() => setOnlyPendingAlerts(prev => !prev)}
                  >
                    {onlyPendingAlerts ? 'Show All Notes' : `View ${pendingAlertCount} Red Alert${pendingAlertCount === 1 ? '' : 's'}`}
                  </Button>
                }
              >
                <strong>{pendingAlertCount} note{pendingAlertCount === 1 ? '' : 's'}</strong> highlighted in <strong>RED</strong> with outstanding tasks or touch-ups still pending.
              </Alert>
            )}
            {groupedNotes.map((group) => (
              <Box key={group.buildingId} sx={{ mb: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                  <BuildingIcon color="primary" fontSize="small" />
                  <Typography variant="h6" component="h2">
                    {group.name}
                  </Typography>
                  <Chip label={`${group.notes.length} note${group.notes.length === 1 ? '' : 's'}`} size="small" />
                </Box>

                <Grid container spacing={3}>
                  {group.notes.map((note) => {
                    const priorityConfig = getPriorityConfig(note.priority);
                    const scheduledDate = note.visitDate ? new Date(note.visitDate) : null;
                    const createdDate = note.createdAt ? new Date(note.createdAt) : null;
                    const noteColor = note.color || 'default';
                    const isHexColor = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(noteColor);
                    const presetColor = colors.find(c => c.value === noteColor);
                    const resolvedBorderColor = isHexColor ? noteColor : (presetColor?.color || colors[0].color);
                    const hasRedAlert = isNoteRedAlert(note);
                    const openPendingTasks = (note.pendingTasks || []).filter(t => t.status !== 'completed');
                    const cardAccentColor = hasRedAlert ? '#d32f2f' : resolvedBorderColor;
                    const attachments = Array.isArray(note.attachments) ? note.attachments : [];
                    const firstAttachmentUrl = normalizeAttachmentUrl(attachments?.[0]?.url);

                    return (
                      <Grid item xs={12} md={6} lg={4} key={note._id || note.id}>
                        <Card
                          sx={{
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            borderLeft: `${hasRedAlert ? 6 : 4}px solid ${cardAccentColor}`,
                            border: hasRedAlert ? '2px solid #d32f2f' : undefined,
                            bgcolor: hasRedAlert ? 'rgba(211, 47, 47, 0.06)' : undefined,
                          }}
                        >
                          <CardContent sx={{ flexGrow: 1 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, gap: 1 }}>
                              <Typography variant="h6" gutterBottom noWrap sx={{ flexGrow: 1, color: hasRedAlert ? '#b71c1c' : undefined }}>
                                {note.title}
                              </Typography>
                              <Chip
                                icon={hasRedAlert ? <FlagIcon /> : (note.processedToWorkOrder || note.status === 'processed' ? <CheckCircleIcon /> : undefined)}
                                label={hasRedAlert ? 'PENDING TASK' : (note.processedToWorkOrder || note.status === 'processed' ? 'Processed' : 'Active')}
                                color={hasRedAlert ? 'error' : (note.processedToWorkOrder || note.status === 'processed' ? 'success' : 'default')}
                                size="small"
                              />
                            </Box>

                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 'bold' }}>
                              {group.name}
                            </Typography>

                            {scheduledDate && (
                              <Typography variant="body2" color="primary" sx={{ mb: 1 }}>
                                Scheduled: {format(scheduledDate, 'MMM dd, yyyy hh:mm a')}
                              </Typography>
                            )}

                            {note.workers && note.workers.length > 0 && (
                              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                <strong>Workers:</strong> {note.workers.join(', ')}
                              </Typography>
                            )}

                            <Typography variant="body2" sx={{ mb: 2 }}>
                              {note.content}
                            </Typography>

                            {/* Outstanding Pending Tasks / Touch-Up Box (RED ALERT) */}
                            {hasRedAlert && (
                              <Box
                                sx={{
                                  p: 1.25,
                                  mb: 2,
                                  borderRadius: 1,
                                  bgcolor: 'rgba(211, 47, 47, 0.1)',
                                  border: '1px solid #ef9a9a',
                                }}
                              >
                                <Typography variant="caption" fontWeight="bold" color="error.dark" display="block" sx={{ mb: 0.5 }}>
                                  OUTSTANDING / PENDING ITEMS:
                                </Typography>
                                {openPendingTasks.length > 0 ? openPendingTasks.map((task) => (
                                  <Box key={task._id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                    <Typography variant="caption" color="error.dark">
                                      • <strong>{String(task.reason || '').replace('_', ' ')}:</strong> {task.text}
                                      {task.scheduledDate ? ` (Date: ${format(new Date(task.scheduledDate), 'MMM dd, yyyy')})` : ''}
                                    </Typography>
                                    <Button
                                      size="small"
                                      color="success"
                                      sx={{ minWidth: 0, py: 0, px: 0.75, fontSize: 11 }}
                                      onClick={() => handleResolvePendingTask(note._id, task._id)}
                                      disabled={isUpdatingPending}
                                    >
                                      Done
                                    </Button>
                                  </Box>
                                )) : (
                                  <Typography variant="caption" color="error.dark">
                                    • {note.pendingReason ? note.pendingReason.replace('_', ' ') : 'Pending follow-up required'}
                                  </Typography>
                                )}
                              </Box>
                            )}

                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
                              <Button
                                size="small"
                                color="error"
                                variant={hasRedAlert ? 'contained' : 'outlined'}
                                startIcon={<FlagIcon />}
                                onClick={() => handleOpenPendingDialog(note)}
                              >
                                {hasRedAlert ? 'Add Pending / Touch-Up' : 'Flag Pending / Touch-Up'}
                              </Button>
                              {hasRedAlert && (
                                <Button
                                  size="small"
                                  color="success"
                                  variant="outlined"
                                  startIcon={<CheckCircleIcon />}
                                  onClick={() => handleResolveAllPending(note._id)}
                                  disabled={isUpdatingPending}
                                >
                                  Resolve All
                                </Button>
                              )}
                            </Box>

                            {firstAttachmentUrl && (
                              <Box sx={{ mb: 2 }}>
                                <Box
                                  component="img"
                                  src={firstAttachmentUrl}
                                  alt="Note attachment"
                                  sx={{
                                    width: '100%',
                                    maxHeight: 180,
                                    objectFit: 'cover',
                                    borderRadius: 1,
                                    cursor: 'pointer',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                  }}
                                  onClick={() => {
                                    setPreviewPhotoUrl(firstAttachmentUrl);
                                    setPhotoPreviewOpen(true);
                                  }}
                                />
                                {attachments.length > 1 && (
                                  <Typography variant="caption" color="text.secondary">
                                    +{attachments.length - 1} more
                                  </Typography>
                                )}
                              </Box>
                            )}

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                <Chip
                                  label={note.type || 'General Note'}
                                  color="primary"
                                  size="small"
                                  variant="outlined"
                                />
                                <Chip
                                  label={priorityConfig.label}
                                  color={priorityConfig.color}
                                  size="small"
                                />
                                {note.estimateStatus && note.estimateStatus !== 'not_applicable' && (
                                  <Chip
                                    label={estimateStatuses.find(s => s.value === note.estimateStatus)?.label || note.estimateStatus}
                                    color={note.estimateStatus === 'accepted' ? 'success' : note.estimateStatus === 'rejected' ? 'error' : 'warning'}
                                    size="small"
                                  />
                                )}
                              </Box>

                              {hasPermission(['update:notes', 'delete:notes']) && (
                                <Box>
                                  {hasPermission(['update:notes']) && !(note.processedToWorkOrder || note.status === 'processed') && (
                                    <IconButton
                                      size="small"
                                      onClick={() => handleOpenDialog(note)}
                                      color="primary"
                                    >
                                      <EditIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                  {hasPermission(['delete:notes']) && (
                                    <IconButton
                                      size="small"
                                      onClick={() => handleDeleteNote(note._id)}
                                      disabled={isDeleting}
                                      color="error"
                                    >
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                </Box>
                              )}
                            </Box>

                            <Box sx={{ mt: 2 }}>
                              {createdDate && (
                                <Typography variant="caption" color="text.secondary" display="block">
                                  Created: {format(createdDate, 'MMM dd, yyyy hh:mm a')}
                                </Typography>
                              )}
                              {!scheduledDate && !createdDate && (
                                <Typography variant="caption" color="text.secondary" display="block">
                                  No date provided
                                </Typography>
                              )}
                            </Box>

                            {note.estimateAmount && (
                              <Typography variant="body2" color="success.main" fontWeight="bold" sx={{ mt: 1 }}>
                                Estimate: ${parseFloat(note.estimateAmount).toLocaleString()}
                              </Typography>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            ))}
          </>
        )}

        {/* Add Note FAB for mobile */}
        {hasPermission(['create:notes']) && selectedBuilding && (
          <Fab
            color="primary"
            aria-label="add note"
            onClick={() => handleOpenDialog()}
            sx={{
              position: 'fixed',
              bottom: 16,
              right: 16,
              display: { xs: 'flex', md: 'none' },
            }}
          >
            <AddIcon />
          </Fab>
        )}

        {/* Add/Edit Note Dialog */}
        <Dialog
          open={openDialog}
          onClose={handleCloseDialog}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>
            {editingNote ? 'Edit Note' : 'Add New Note'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Visit to check plumbing issues"
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Autocomplete
                  freeSolo
                  options={noteTypesSuggestions}
                  value={formData.type}
                  onInputChange={(event, newValue) => {
                    setFormData({ ...formData, type: newValue });
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Note Type"
                      placeholder="Type or select..."
                      helperText="Enter custom type or select from suggestions"
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Priority</InputLabel>
                  <Select
                    value={formData.priority}
                    label="Priority"
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    {priorities.map((priority) => (
                      <MenuItem key={priority.value} value={priority.value}>
                        {priority.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Color / Urgency</InputLabel>
                  <Select
                    value={formData.color}
                    label="Color / Urgency"
                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  >
                    {colors.map((color) => (
                      <MenuItem key={color.value} value={color.value}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: 20, height: 20, bgcolor: color.color, borderRadius: 1 }} />
                          {color.label}
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Estimate Status</InputLabel>
                  <Select
                    value={formData.estimateStatus}
                    label="Estimate Status"
                    onChange={(e) => setFormData({ ...formData, estimateStatus: e.target.value })}
                  >
                    {estimateStatuses.map((status) => (
                      <MenuItem key={status.value} value={status.value}>
                        {status.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Building</InputLabel>
                  <Select
                    value={formData.building}
                    label="Building"
                    onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                  >
                    {buildings.map((building) => (
                      <MenuItem key={building._id} value={building._id}>
                        {building.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <DateTimePicker
                  label="Visit Date & Time"
                  value={formData.visitDate}
                  onChange={(newValue) => setFormData({ ...formData, visitDate: newValue })}
                  slotProps={{ textField: (params) => <TextField {...params} fullWidth /> }}
                  disablePast={false}
                  disableFuture={false}
                  minDate={null}
                  maxDate={null}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Workers (comma-separated)"
                  value={formData.workersText}
                  onChange={(e) => setFormData({
                    ...formData,
                    workersText: e.target.value,
                  })}
                  placeholder="e.g., John Doe, Jane Smith"
                  helperText="Enter worker names separated by commas"
                />
              </Grid>
              
              {formData.estimateStatus !== 'not_applicable' && (
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Estimate Amount ($)"
                    type="number"
                    value={formData.estimateAmount}
                    onChange={(e) => setFormData({ ...formData, estimateAmount: e.target.value })}
                    placeholder="0.00"
                    InputProps={{
                      startAdornment: <Typography sx={{ mr: 1 }}>$</Typography>,
                    }}
                  />
                </Grid>
              )}
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={6}
                  label="Content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Describe what you observed, what needs to be done, materials needed, etc..."
                />
              </Grid>

              <Grid item xs={12}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                  <Button variant="outlined" component="label">
                    Upload Photos
                    <input type="file" accept="image/*" multiple hidden onChange={handleAddAttachments} />
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    Max 5MB each
                  </Typography>
                </Box>

                {(formData.attachments || []).length > 0 && (
                  <Grid container spacing={1} sx={{ mt: 1 }}>
                    {(formData.attachments || []).map((a) => (
                      <Grid item xs={4} sm={3} md={2} key={a.filename || a.url}>
                        <Box sx={{ position: 'relative' }}>
                          <Box
                            component="img"
                            src={normalizeAttachmentUrl(a.url)}
                            alt={a.filename || 'attachment'}
                            sx={{
                              width: '100%',
                              height: 80,
                              objectFit: 'cover',
                              borderRadius: 1,
                              cursor: 'pointer',
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                            onClick={() => {
                              setPreviewPhotoUrl(normalizeAttachmentUrl(a.url));
                              setPhotoPreviewOpen(true);
                            }}
                          />
                          <IconButton
                            size="small"
                            onClick={() => handleRemoveAttachment(a.filename)}
                            sx={{
                              position: 'absolute',
                              top: 2,
                              right: 2,
                              backgroundColor: 'rgba(255,255,255,0.9)',
                            }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                )}
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog} startIcon={<CancelIcon />}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveNote} 
              variant="contained" 
              startIcon={<SaveIcon />}
              disabled={isCreating || isUpdating}
            >
              {editingNote ? 'Update' : 'Save'} Note
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog open={photoPreviewOpen} onClose={() => setPhotoPreviewOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>Photo</DialogTitle>
          <DialogContent dividers>
            {previewPhotoUrl ? (
              <Box
                component="img"
                src={previewPhotoUrl}
                alt="Preview"
                sx={{ width: '100%', maxHeight: '75vh', objectFit: 'contain' }}
              />
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPhotoPreviewOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        {/* Flag Pending Task / Touch-Up Dialog (Turns Note RED + Alerts Bell) */}
        <Dialog open={Boolean(pendingDialogNote)} onClose={() => setPendingDialogNote(null)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ color: 'error.main' }}>
            Flag Pending Task / Touch-Up (Red Alert)
          </DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Note: <strong>{pendingDialogNote?.title}</strong> — flagging a pending task highlights this note in <strong>RED</strong> and sends an alert to supervisors.
            </Typography>
            <FormControl component="fieldset" sx={{ mb: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Reason</Typography>
              <RadioGroup
                row
                value={pendingTaskForm.reason}
                onChange={(e) => setPendingTaskForm(prev => ({ ...prev, reason: e.target.value }))}
              >
                <FormControlLabel value="touch_up" control={<Radio size="small" color="error" />} label="Touch-Up" />
                <FormControlLabel value="painting" control={<Radio size="small" color="error" />} label="Re-clean (Painting)" />
                <FormControlLabel value="reclean" control={<Radio size="small" color="error" />} label="General Re-clean" />
                <FormControlLabel value="missing_task" control={<Radio size="small" color="error" />} label="Incomplete Task" />
                <FormControlLabel value="manager_request" control={<Radio size="small" color="error" />} label="Manager Request" />
                <FormControlLabel value="other" control={<Radio size="small" color="error" />} label="Other" />
              </RadioGroup>
            </FormControl>
            <TextField
              fullWidth
              label="What still needs to be done?"
              placeholder="e.g., Manager requested touch-up on bedroom & hallway after painting"
              value={pendingTaskForm.text}
              onChange={(e) => setPendingTaskForm(prev => ({ ...prev, text: e.target.value }))}
              multiline
              minRows={3}
              sx={{ mb: 2 }}
            />
            <DatePicker
              label="Target Return / Touch-Up Date (optional)"
              value={pendingTaskForm.scheduledDate}
              onChange={(d) => setPendingTaskForm(prev => ({ ...prev, scheduledDate: d }))}
              slotProps={{ textField: { fullWidth: true, size: 'small' } }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPendingDialogNote(null)}>Cancel</Button>
            <Button
              variant="contained"
              color="error"
              startIcon={<FlagIcon />}
              onClick={handleSubmitPendingTask}
              disabled={isUpdatingPending}
            >
              {isUpdatingPending ? 'Saving...' : 'Mark Pending (RED Alert)'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default NotesSheet;
