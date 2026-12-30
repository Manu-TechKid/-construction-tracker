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
  FormatPaint as PaintIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useAddPaintSpecMutation,
  useUpdatePaintSpecMutation,
  useDeletePaintSpecMutation,
} from '../../features/buildings/buildingsApiSlice';

const SHEEN_OPTIONS = [
  { value: 'flat', label: 'Flat' },
  { value: 'matte', label: 'Matte' },
  { value: 'eggshell', label: 'Eggshell' },
  { value: 'satin', label: 'Satin' },
  { value: 'semi-gloss', label: 'Semi-Gloss' },
  { value: 'gloss', label: 'Gloss' },
  { value: 'primer', label: 'Primer' },
  { value: 'other', label: 'Other' },
];

const EMPTY_FORM = {
  surface: '',
  brand: '',
  colorName: '',
  colorCode: '',
  sheen: 'eggshell',
  locationScope: 'All Units',
  notes: '',
};

const PaintSpecsTab = ({ building, canEdit = true }) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSpec, setEditingSpec] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);

  const [addPaintSpec, { isLoading: isAdding }] = useAddPaintSpecMutation();
  const [updatePaintSpec, { isLoading: isUpdating }] = useUpdatePaintSpecMutation();
  const [deletePaintSpec] = useDeletePaintSpecMutation();

  const specs = building?.paintSpecs || [];

  const handleOpenAdd = () => {
    setEditingSpec(null);
    setFormValues(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (spec) => {
    setEditingSpec(spec);
    setFormValues({
      surface: spec.surface || '',
      brand: spec.brand || '',
      colorName: spec.colorName || '',
      colorCode: spec.colorCode || '',
      sheen: spec.sheen || 'eggshell',
      locationScope: spec.locationScope || 'All Units',
      notes: spec.notes || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formValues.surface.trim() || !formValues.colorCode.trim()) {
      toast.error('Surface and paint/finish code are required');
      return;
    }

    try {
      if (editingSpec) {
        await updatePaintSpec({
          buildingId: building._id,
          specId: editingSpec._id,
          data: formValues,
        }).unwrap();
        toast.success('Paint & finish specification updated');
      } else {
        await addPaintSpec({
          buildingId: building._id,
          data: formValues,
        }).unwrap();
        toast.success('Paint & finish specification added');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to save paint specification');
    }
  };

  const handleDelete = async (spec) => {
    if (!window.confirm(`Delete paint spec "${spec.surface} — ${spec.colorCode}"?`)) return;
    try {
      await deletePaintSpec({ buildingId: building._id, specId: spec._id }).unwrap();
      toast.success('Paint specification removed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete paint specification');
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6">Paint & Finish Specifications ({specs.length})</Typography>
          <Typography variant="body2" color="text.secondary">
            Permanent record of approved paint codes, brands, sheens, and finishes for this property.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Paint Spec
          </Button>
        )}
      </Box>

      {specs.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <PaintIcon color="disabled" sx={{ fontSize: 40, mb: 1 }} />
          <Typography color="text.secondary">
            No paint or finish codes registered yet. Save exact codes (e.g., SW 7029 Agreeable Gray) so your team can look them up in seconds.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Surface / Item</TableCell>
                <TableCell>Brand</TableCell>
                <TableCell>Color Name</TableCell>
                <TableCell>Code</TableCell>
                <TableCell>Sheen</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell>Notes</TableCell>
                {canEdit && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {specs.map((spec) => (
                <TableRow key={spec._id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {spec.surface}
                    </Typography>
                  </TableCell>
                  <TableCell>{spec.brand || '—'}</TableCell>
                  <TableCell>{spec.colorName || '—'}</TableCell>
                  <TableCell>
                    <Chip label={spec.colorCode} size="small" color="primary" variant="outlined" />
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{spec.sheen || '—'}</TableCell>
                  <TableCell>{spec.locationScope || 'All Units'}</TableCell>
                  <TableCell sx={{ maxWidth: 220 }}>
                    <Typography variant="caption" color="text.secondary">
                      {spec.notes || '—'}
                    </Typography>
                  </TableCell>
                  {canEdit && (
                    <TableCell align="right">
                      <Tooltip title="Edit">
                        <IconButton size="small" color="primary" onClick={() => handleOpenEdit(spec)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => handleDelete(spec)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>{editingSpec ? 'Edit Paint / Finish Spec' : 'Add Paint / Finish Spec'}</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  label="Surface / Room"
                  placeholder="e.g., Walls, Trim / Baseboard, Ceiling"
                  value={formValues.surface}
                  onChange={(e) => setFormValues({ ...formValues, surface: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Brand"
                  placeholder="e.g., Sherwin-Williams, Benjamin Moore"
                  value={formValues.brand}
                  onChange={(e) => setFormValues({ ...formValues, brand: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Color / Finish Name"
                  placeholder="e.g., Agreeable Gray"
                  value={formValues.colorName}
                  onChange={(e) => setFormValues({ ...formValues, colorName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  label="Color / Product Code"
                  placeholder="e.g., SW 7029"
                  value={formValues.colorCode}
                  onChange={(e) => setFormValues({ ...formValues, colorCode: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Sheen / Finish</InputLabel>
                  <Select
                    label="Sheen / Finish"
                    value={formValues.sheen}
                    onChange={(e) => setFormValues({ ...formValues, sheen: e.target.value })}
                  >
                    {SHEEN_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Applies To (Scope)"
                  placeholder="e.g., All Units, Lobby, Building A"
                  value={formValues.locationScope}
                  onChange={(e) => setFormValues({ ...formValues, locationScope: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes / Application Instructions"
                  placeholder="e.g., 2 coats required, match existing primer..."
                  value={formValues.notes}
                  onChange={(e) => setFormValues({ ...formValues, notes: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isAdding || isUpdating}>
              {editingSpec ? 'Save Changes' : 'Add Spec'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default PaintSpecsTab;
