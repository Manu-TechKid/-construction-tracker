import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  MeetingRoom as AreaIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useAddCommonAreaMutation,
  useUpdateCommonAreaMutation,
  useDeleteCommonAreaMutation,
} from '../../features/buildings/buildingsApiSlice';

const AREA_TYPES = [
  { value: 'lobby', label: 'Lobby' },
  { value: 'hallway', label: 'Hallway' },
  { value: 'stairwell', label: 'Stairwell' },
  { value: 'elevator', label: 'Elevator' },
  { value: 'gym', label: 'Gym / Fitness' },
  { value: 'pool', label: 'Pool Area' },
  { value: 'laundry', label: 'Laundry Room' },
  { value: 'garage', label: 'Garage / Parking' },
  { value: 'roof', label: 'Roof' },
  { value: 'office', label: 'Leasing / Management Office' },
  { value: 'courtyard', label: 'Courtyard / Exterior' },
  { value: 'other', label: 'Other' },
];

const STATUS_MAP = {
  active: { label: 'Active', color: 'success' },
  under_maintenance: { label: 'Under Maintenance', color: 'warning' },
  under_renovation: { label: 'Under Renovation', color: 'info' },
};

const EMPTY_FORM = {
  name: '',
  areaType: 'lobby',
  floor: '',
  areaSqFt: '',
  status: 'active',
  notes: '',
};

const CommonAreasTab = ({ building, canEdit = true }) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);

  const [addCommonArea, { isLoading: isAdding }] = useAddCommonAreaMutation();
  const [updateCommonArea, { isLoading: isUpdating }] = useUpdateCommonAreaMutation();
  const [deleteCommonArea] = useDeleteCommonAreaMutation();

  const areas = building?.commonAreas || [];

  const handleOpenAdd = () => {
    setEditingArea(null);
    setFormValues(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (area) => {
    setEditingArea(area);
    setFormValues({
      name: area.name || '',
      areaType: area.areaType || 'other',
      floor: area.floor || '',
      areaSqFt: area.areaSqFt ?? '',
      status: area.status || 'active',
      notes: area.notes || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formValues.name.trim()) {
      toast.error('Common area name is required');
      return;
    }

    const payload = {
      ...formValues,
      name: formValues.name.trim(),
      areaSqFt: formValues.areaSqFt === '' ? undefined : Number(formValues.areaSqFt),
    };

    try {
      if (editingArea) {
        await updateCommonArea({
          buildingId: building._id,
          areaId: editingArea._id,
          data: payload,
        }).unwrap();
        toast.success('Common area updated');
      } else {
        await addCommonArea({
          buildingId: building._id,
          data: payload,
        }).unwrap();
        toast.success('Common area added');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to save common area');
    }
  };

  const handleDelete = async (area) => {
    if (!window.confirm(`Delete common area "${area.name}"?`)) return;
    try {
      await deleteCommonArea({ buildingId: building._id, areaId: area._id }).unwrap();
      toast.success('Common area removed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete common area');
    }
  };

  const getTypeLabel = (val) => AREA_TYPES.find((t) => t.value === val)?.label || val;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6">Common Areas ({areas.length})</Typography>
          <Typography variant="body2" color="text.secondary">
            Track lobbies, hallways, gyms, pools, and shared spaces separately from apartments.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Common Area
          </Button>
        )}
      </Box>

      {areas.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <AreaIcon color="disabled" sx={{ fontSize: 40, mb: 1 }} />
          <Typography color="text.secondary">
            No common areas recorded for this property yet.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Area Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Floor</TableCell>
                <TableCell align="right">Sq Ft</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Notes</TableCell>
                {canEdit && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {areas.map((area) => {
                const statusInfo = STATUS_MAP[area.status] || { label: area.status, color: 'default' };
                return (
                  <TableRow key={area._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {area.name}
                      </Typography>
                    </TableCell>
                    <TableCell>{getTypeLabel(area.areaType)}</TableCell>
                    <TableCell>{area.floor || '—'}</TableCell>
                    <TableCell align="right">{area.areaSqFt ? area.areaSqFt.toLocaleString() : '—'}</TableCell>
                    <TableCell>
                      <Chip label={statusInfo.label} color={statusInfo.color} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>
                      <Typography variant="caption" color="text.secondary">
                        {area.notes || '—'}
                      </Typography>
                    </TableCell>
                    {canEdit && (
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" color="primary" onClick={() => handleOpenEdit(area)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => handleDelete(area)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>{editingArea ? 'Edit Common Area' : 'Add Common Area'}</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={7}>
                <TextField
                  fullWidth
                  required
                  label="Area Name"
                  placeholder="e.g., Main Lobby, 3rd Floor Hallway"
                  value={formValues.name}
                  onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={5}>
                <FormControl fullWidth>
                  <InputLabel>Area Type</InputLabel>
                  <Select
                    label="Area Type"
                    value={formValues.areaType}
                    onChange={(e) => setFormValues({ ...formValues, areaType: e.target.value })}
                  >
                    {AREA_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  label="Floor"
                  placeholder="e.g., 1, Lobby, B1"
                  value={formValues.floor}
                  onChange={(e) => setFormValues({ ...formValues, floor: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  type="number"
                  label="Area (Sq Ft)"
                  inputProps={{ min: 0 }}
                  value={formValues.areaSqFt}
                  onChange={(e) => setFormValues({ ...formValues, areaSqFt: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    label="Status"
                    value={formValues.status}
                    onChange={(e) => setFormValues({ ...formValues, status: e.target.value })}
                  >
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="under_maintenance">Under Maintenance</MenuItem>
                    <MenuItem value="under_renovation">Under Renovation</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes"
                  value={formValues.notes}
                  onChange={(e) => setFormValues({ ...formValues, notes: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isAdding || isUpdating}>
              {editingArea ? 'Save Changes' : 'Add Area'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default CommonAreasTab;
