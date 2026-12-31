import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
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
  Badge as BadgeIcon,
  ContentCopy as CopyIcon,
  Delete as DeleteIcon,
  Description as ResumeIcon,
  Link as LinkIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
  WhatsApp as WhatsAppIcon,
  RateReview as ReviewIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useCreateStaffInviteMutation,
  useDeleteStaffApplicationMutation,
  useGetStaffApplicationsQuery,
  useRegenerateStaffInviteLinkMutation,
  useUpdateStaffApplicationStatusMutation,
} from '../../features/staffApplications/staffApplicationsApiSlice';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/dateUtils';
import {
  APPLICATION_STATUS_META,
  APPLICATION_TYPE_OPTIONS,
  getFullUploadUrl,
  labelForPosition,
} from '../../components/staffApplications/staffApplicationConstants';
import StaffApplicationDetailDialog from '../../components/staffApplications/StaffApplicationDetailDialog';

const StaffApplicationsAdmin = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'superuser';
  const canManage = isAdmin || user?.role === 'manager';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    applicationType: 'unified',
    fullLegalName: '',
    phone: '',
    email: '',
    expiryDays: 30,
    internalNotes: '',
  });
  const [generatedApp, setGeneratedApp] = useState(null);

  const [viewApp, setViewApp] = useState(null);
  const [reviewApp, setReviewApp] = useState(null);
  const [reviewForm, setReviewForm] = useState({ status: 'approved', reviewNotes: '', receivedBy: '', remarks: '' });

  const { data, isLoading, error } = useGetStaffApplicationsQuery({
    search: search.trim() || undefined,
    status: statusFilter,
    applicationType: typeFilter,
  });

  const [createInvite, { isLoading: isCreatingInvite }] = useCreateStaffInviteMutation();
  const [updateStatus, { isLoading: isUpdatingStatus }] = useUpdateStaffApplicationStatusMutation();
  const [regenerateLink] = useRegenerateStaffInviteLinkMutation();
  const [deleteApplication] = useDeleteStaffApplicationMutation();

  const applications = data?.data?.applications || [];
  const stats = data?.stats || { total: 0, invited: 0, submitted: 0, hired: 0 };

  const copyLink = async (url) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Application link copied to clipboard!');
    } catch {
      toast.info(url);
    }
  };

  const handleGenerateInvite = async (e) => {
    e.preventDefault();
    try {
      const res = await createInvite(inviteForm).unwrap();
      const created = res?.data?.application;
      setGeneratedApp(created);
      toast.success('Shareable application link created!');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to generate application link');
    }
  };

  const handleOpenReview = (app) => {
    setReviewApp(app);
    setReviewForm({
      status: app.status === 'submitted' ? 'under_review' : app.status,
      reviewNotes: app.reviewNotes || '',
      receivedBy: app.officeUse?.receivedBy || user?.name || '',
      remarks: app.officeUse?.remarks || '',
    });
  };

  const handleSaveReview = async () => {
    if (!reviewApp) return;
    try {
      await updateStatus({
        id: reviewApp._id,
        status: reviewForm.status,
        reviewNotes: reviewForm.reviewNotes,
        officeUse: {
          receivedBy: reviewForm.receivedBy,
          remarks: reviewForm.remarks,
        },
      }).unwrap();
      toast.success('Application status updated');
      setReviewApp(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to update status');
    }
  };

  const handleRegenerate = async (app) => {
    try {
      const res = await regenerateLink({ id: app._id, expiryDays: 30 }).unwrap();
      const newUrl = res?.data?.application?.inviteUrl;
      if (newUrl) await copyLink(newUrl);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to regenerate link');
    }
  };

  const handleDelete = async (app) => {
    if (!window.confirm(`Delete application ${app.applicationNumber}?`)) return;
    try {
      await deleteApplication(app._id).unwrap();
      toast.success('Application removed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete application');
    }
  };

  const buildWhatsAppUrl = (app) => {
    const name = app?.applicantInfo?.fullLegalName ? ` ${app.applicantInfo.fullLegalName}` : '';
    const msg = `Hi${name}, please complete your DSJ Construction & Services LLC employment application using this secure link:\n${app?.inviteUrl || ''}`;
    const phoneDigits = String(app?.applicantInfo?.phone || '').replace(/\D/g, '');
    return phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 4 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          mb: 3,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <BadgeIcon sx={{ fontSize: 36, color: '#0D7C7B' }} />
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Staff Applications &amp; CVs
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Send private intake links to new candidates &amp; store cleaning/construction résumés securely
            </Typography>
          </Box>
        </Box>
        {canManage && (
          <Button
            variant="contained"
            startIcon={<LinkIcon />}
            sx={{ bgcolor: '#0D7C7B', '&:hover': { bgcolor: '#0A6463' } }}
            onClick={() => {
              setGeneratedApp(null);
              setInviteForm({
                applicationType: 'unified',
                fullLegalName: '',
                phone: '',
                email: '',
                expiryDays: 30,
                internalNotes: '',
              });
              setInviteOpen(true);
            }}
          >
            Generate Application Link
          </Button>
        )}
      </Box>

      {/* KPIs */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'TOTAL RECORDS', value: stats.total, color: '#102A43' },
          { label: 'LINK SENT / PENDING', value: stats.invited, color: '#64748b' },
          { label: 'SUBMITTED / REVIEW', value: stats.submitted, color: '#d97706' },
          { label: 'APPROVED / HIRED', value: stats.hired, color: '#0D7C7B' },
        ].map((k) => (
          <Grid item xs={6} md={3} key={k.label}>
            <Card variant="outlined" sx={{ borderLeft: `4px solid ${k.color}` }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  {k.label}
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ color: k.color }}>
                  {k.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filters */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={5}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by ref #, applicant name, phone, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Application Type</InputLabel>
              <Select
                label="Application Type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <MenuItem value="all">All Types</MenuItem>
                {APPLICATION_TYPE_OPTIONS.map((t) => (
                  <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="all">All Statuses</MenuItem>
                {Object.entries(APPLICATION_STATUS_META).map(([key, meta]) => (
                  <MenuItem key={key} value={key}>{meta.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error?.data?.message || 'Failed to load staff applications'}
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Ref # / Date</TableCell>
              <TableCell>Applicant</TableCell>
              <TableCell>Type / Positions</TableCell>
              <TableCell>Availability</TableCell>
              <TableCell align="center">CV</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : applications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    No applications yet. Click &ldquo;Generate Application Link&rdquo; to invite a worker to fill out their résumé.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              applications.map((app) => {
                const st = APPLICATION_STATUS_META[app.status] || { label: app.status, color: 'default' };
                const availDays = (app.weeklyAvailability || []).filter((d) => d.available).map((d) => d.day.slice(0, 3));
                return (
                  <TableRow key={app._id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography variant="body2" fontWeight={700}>
                        {app.applicationNumber}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {app.submittedAt ? `Submitted ${formatDate(app.submittedAt)}` : `Created ${formatDate(app.createdAt)}`}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {app.applicantInfo?.fullLegalName || 'Pending Candidate'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[app.applicantInfo?.phone, app.applicantInfo?.email].filter(Boolean).join(' • ') || 'Awaiting details'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ textTransform: 'capitalize', fontWeight: 600 }} display="block">
                        {app.applicationType}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {(app.positionDetails?.positionsOfInterest || []).map(labelForPosition).join(', ') || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {availDays.length > 0 ? availDays.join(', ') : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      {app.resumeFile?.url ? (
                        <Tooltip title="Open Uploaded CV">
                          <IconButton
                            size="small"
                            color="primary"
                            component={Link}
                            href={getFullUploadUrl(app.resumeFile.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ResumeIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip label={st.label} color={st.color} size="small" />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {app.inviteUrl && (
                        <>
                          <Tooltip title="Copy Application Link">
                            <IconButton size="small" onClick={() => copyLink(app.inviteUrl)}>
                              <CopyIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Send via WhatsApp">
                            <IconButton
                              size="small"
                              sx={{ color: '#25D366' }}
                              component={Link}
                              href={buildWhatsAppUrl(app)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <WhatsAppIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                      <Tooltip title="View Full Application / Print PDF">
                        <IconButton size="small" color="primary" onClick={() => setViewApp(app)}>
                          <ViewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {canManage && (
                        <>
                          <Tooltip title="Review / Update Status">
                            <IconButton size="small" color="warning" onClick={() => handleOpenReview(app)}>
                              <ReviewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Regenerate & Copy New Link (30 days)">
                            <IconButton size="small" onClick={() => handleRegenerate(app)}>
                              <RefreshIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                      {isAdmin && (
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => handleDelete(app)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Generate Invite Link Dialog */}
      <Dialog open={inviteOpen} onClose={() => setInviteOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Generate Candidate Application Link</DialogTitle>
        {!generatedApp ? (
          <form onSubmit={handleGenerateInvite}>
            <DialogContent dividers>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Creates a private, no-login link for the unified DSJ Employment Application (Construction, Maintenance, Repairs, Painting &amp; Cleaning). Send it via WhatsApp, SMS, or email.
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={7}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Application Type</InputLabel>
                    <Select
                      label="Application Type"
                      value={inviteForm.applicationType}
                      onChange={(e) => setInviteForm({ ...inviteForm, applicationType: e.target.value })}
                    >
                      {APPLICATION_TYPE_OPTIONS.map((t) => (
                        <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={5}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label="Expires in (days)"
                    inputProps={{ min: 1, max: 365 }}
                    value={inviteForm.expiryDays}
                    onChange={(e) => setInviteForm({ ...inviteForm, expiryDays: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Candidate Name (optional pre-fill)"
                    value={inviteForm.fullLegalName}
                    onChange={(e) => setInviteForm({ ...inviteForm, fullLegalName: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Phone / WhatsApp (optional)"
                    value={inviteForm.phone}
                    onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    type="email"
                    label="Email (optional)"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    size="small"
                    multiline
                    rows={2}
                    label="Internal Note (hidden from candidate)"
                    value={inviteForm.internalNotes}
                    onChange={(e) => setInviteForm({ ...inviteForm, internalNotes: e.target.value })}
                  />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button
                type="submit"
                variant="contained"
                disabled={isCreatingInvite}
                sx={{ bgcolor: '#0D7C7B', '&:hover': { bgcolor: '#0A6463' } }}
              >
                {isCreatingInvite ? 'Creating...' : 'Create Secure Link'}
              </Button>
            </DialogActions>
          </form>
        ) : (
          <>
            <DialogContent dividers>
              <Alert severity="success" sx={{ mb: 2 }}>
                Link created for <strong>{generatedApp.applicationNumber}</strong>!
              </Alert>
              <TextField
                fullWidth
                size="small"
                label="Shareable Application Link"
                value={generatedApp.inviteUrl || ''}
                InputProps={{ readOnly: true }}
                sx={{ mb: 2 }}
              />
              <Stack direction="row" spacing={1.5} flexWrap="wrap">
                <Button
                  variant="contained"
                  startIcon={<CopyIcon />}
                  onClick={() => copyLink(generatedApp.inviteUrl)}
                >
                  Copy Link
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<WhatsAppIcon />}
                  sx={{ color: '#25D366', borderColor: '#25D366' }}
                  component={Link}
                  href={buildWhatsAppUrl(generatedApp)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Share on WhatsApp
                </Button>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setInviteOpen(false)}>Done</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Review Status Dialog */}
      <Dialog open={Boolean(reviewApp)} onClose={() => setReviewApp(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Review {reviewApp?.applicationNumber}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={reviewForm.status}
                onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
              >
                {Object.entries(APPLICATION_STATUS_META).map(([key, meta]) => (
                  <MenuItem key={key} value={key}>{meta.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              size="small"
              label="Received By (Office Use)"
              value={reviewForm.receivedBy}
              onChange={(e) => setReviewForm({ ...reviewForm, receivedBy: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              multiline
              rows={2}
              label="Office Remarks"
              value={reviewForm.remarks}
              onChange={(e) => setReviewForm({ ...reviewForm, remarks: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              multiline
              rows={2}
              label="Review Notes"
              value={reviewForm.reviewNotes}
              onChange={(e) => setReviewForm({ ...reviewForm, reviewNotes: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewApp(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveReview} disabled={isUpdatingStatus}>
            Save Status
          </Button>
        </DialogActions>
      </Dialog>

      <StaffApplicationDetailDialog
        open={Boolean(viewApp)}
        onClose={() => setViewApp(null)}
        application={viewApp}
        canRevealBank={isAdmin}
      />
    </Container>
  );
};

export default StaffApplicationsAdmin;
