import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  Link,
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
  FolderOpen as VaultIcon,
  OpenInNew as OpenIcon,
  UploadFile as UploadIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useAddBuildingDocumentMutation,
  useDeleteBuildingDocumentMutation,
} from '../../features/buildings/buildingsApiSlice';
import { formatDate } from '../../utils/dateUtils';

const CATEGORY_OPTIONS = [
  { value: 'contract', label: 'Contract', color: 'primary' },
  { value: 'permit', label: 'Permit', color: 'warning' },
  { value: 'inspection', label: 'Inspection', color: 'info' },
  { value: 'guarantee', label: 'Guarantee / Warranty', color: 'success' },
  { value: 'insurance', label: 'Insurance', color: 'secondary' },
  { value: 'specification', label: 'Specification', color: 'default' },
  { value: 'other', label: 'Other', color: 'default' },
];

const getApiBaseUrl = () => {
  const defaultUrl = 'https://construction-tracker-webapp.onrender.com/api/v1';
  const envUrl = (process.env.REACT_APP_API_URL || '').trim();
  return (/^https?:\/\//i.test(envUrl) ? envUrl : defaultUrl).replace(/\/+$/, '');
};

const getFullDocUrl = (url) => {
  if (!url) return '#';
  if (/^https?:\/\//i.test(url)) return url;
  const origin = getApiBaseUrl().replace(/\/api\/v1$/i, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
};

const EMPTY_FORM = {
  title: '',
  category: 'contract',
  url: '',
  filename: '',
  expirationDate: '',
  notes: '',
};

const BuildingDocumentsTab = ({ building, canEdit = true }) => {
  const token = useSelector((state) => state.auth.token);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);

  const [addBuildingDocument, { isLoading: isSaving }] = useAddBuildingDocumentMutation();
  const [deleteBuildingDocument] = useDeleteBuildingDocumentMutation();

  const documents = building?.documents || [];

  const handleOpenAdd = () => {
    setFormValues(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);

      const response = await fetch(`${getApiBaseUrl()}/uploads/building-document`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.message || 'Upload failed');
      }

      const uploadedDoc = payload?.data?.document;
      setFormValues((prev) => ({
        ...prev,
        url: uploadedDoc?.url || '',
        filename: uploadedDoc?.filename || file.name,
        title: prev.title || file.name.replace(/\.[^.]+$/, ''),
      }));
      toast.success('File uploaded — click Save Document to attach it');
    } catch (err) {
      toast.error(err?.message || 'Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formValues.title.trim() || !formValues.url.trim()) {
      toast.error('Document title and file/URL are required');
      return;
    }

    try {
      await addBuildingDocument({
        buildingId: building._id,
        data: {
          title: formValues.title.trim(),
          category: formValues.category,
          url: formValues.url.trim(),
          filename: formValues.filename.trim() || undefined,
          expirationDate: formValues.expirationDate || null,
          notes: formValues.notes.trim(),
        },
      }).unwrap();
      toast.success('Document added to property vault');
      setDialogOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to add document');
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove document "${doc.title}"?`)) return;
    try {
      await deleteBuildingDocument({ buildingId: building._id, docId: doc._id }).unwrap();
      toast.success('Document removed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete document');
    }
  };

  const getCategoryMeta = (cat) =>
    CATEGORY_OPTIONS.find((c) => c.value === cat) || { label: cat, color: 'default' };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6">Document Vault ({documents.length})</Typography>
          <Typography variant="body2" color="text.secondary">
            Store contracts, permits, inspections, guarantees, and insurance certificates.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Document
          </Button>
        )}
      </Box>

      {documents.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <VaultIcon color="disabled" sx={{ fontSize: 40, mb: 1 }} />
          <Typography color="text.secondary">
            No documents uploaded for this property yet.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Title</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Uploaded</TableCell>
                <TableCell>Expires</TableCell>
                <TableCell>Notes</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {documents.map((doc) => {
                const meta = getCategoryMeta(doc.category);
                const isExpired = doc.expirationDate && new Date(doc.expirationDate) < new Date();
                return (
                  <TableRow key={doc._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {doc.title}
                      </Typography>
                      {doc.filename && (
                        <Typography variant="caption" color="text.secondary">
                          {doc.filename}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip label={meta.label} color={meta.color} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>{formatDate(doc.uploadedAt) || '—'}</TableCell>
                    <TableCell>
                      {doc.expirationDate ? (
                        <Chip
                          label={formatDate(doc.expirationDate)}
                          size="small"
                          color={isExpired ? 'error' : 'default'}
                          variant={isExpired ? 'filled' : 'outlined'}
                        />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="caption" color="text.secondary">
                        {doc.notes || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Open Document">
                        <IconButton
                          size="small"
                          color="primary"
                          component={Link}
                          href={getFullDocUrl(doc.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <OpenIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {canEdit && (
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => handleDelete(doc)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>Add Property Document</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Button
                  variant="outlined"
                  component="label"
                  startIcon={uploading ? <CircularProgress size={16} /> : <UploadIcon />}
                  disabled={uploading}
                  fullWidth
                >
                  {uploading
                    ? 'Uploading file...'
                    : formValues.filename
                    ? `Uploaded: ${formValues.filename}`
                    : 'Upload File (PDF, Image, Word, Excel — max 15 MB)'}
                  <input
                    type="file"
                    hidden
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.txt"
                    onChange={handleFileUpload}
                  />
                </Button>
              </Grid>
              <Grid item xs={12} sm={7}>
                <TextField
                  fullWidth
                  required
                  label="Document Title"
                  placeholder="e.g., 2026 Service Contract"
                  value={formValues.title}
                  onChange={(e) => setFormValues({ ...formValues, title: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={5}>
                <FormControl fullWidth>
                  <InputLabel>Category</InputLabel>
                  <Select
                    label="Category"
                    value={formValues.category}
                    onChange={(e) => setFormValues({ ...formValues, category: e.target.value })}
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
                  label="File Path or External URL"
                  placeholder="Auto-filled on upload, or paste Google Drive / cloud link"
                  value={formValues.url}
                  onChange={(e) => setFormValues({ ...formValues, url: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="date"
                  label="Expiration Date (Optional)"
                  InputLabelProps={{ shrink: true }}
                  value={formValues.expirationDate}
                  onChange={(e) => setFormValues({ ...formValues, expirationDate: e.target.value })}
                />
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
            <Button type="submit" variant="contained" disabled={isSaving || uploading}>
              Save Document
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default BuildingDocumentsTab;
