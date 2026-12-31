import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  Description as ResumeIcon,
  Lock as LockIcon,
  Print as PrintIcon,
  Visibility as RevealIcon,
  VisibilityOff as HideIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import { useRevealStaffBankDetailsMutation } from '../../features/staffApplications/staffApplicationsApiSlice';
import { formatDate } from '../../utils/dateUtils';
import {
  APPLICATION_STATUS_META,
  DSJ_LOGO_URL,
  getFullUploadUrl,
  labelForEmploymentPreference,
  labelForPosition,
  labelForSkill,
} from './staffApplicationConstants';

const NAVY = '#102A43';
const TEAL = '#0D7C7B';

const SectionBar = ({ num, title }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      bgcolor: '#F0F4F8',
      borderRadius: 1,
      overflow: 'hidden',
      mt: 2.5,
      mb: 1.25,
    }}
  >
    <Box sx={{ bgcolor: TEAL, color: '#fff', fontWeight: 700, fontSize: 12, px: 1.25, py: 0.5 }}>
      {num}
    </Box>
    <Typography variant="caption" sx={{ fontWeight: 700, color: NAVY, px: 1.5, letterSpacing: 0.5 }}>
      {title}
    </Typography>
  </Box>
);

const Field = ({ label, value }) => (
  <Box>
    <Typography variant="caption" color="text.secondary" display="block">
      {label}
    </Typography>
    <Typography variant="body2" fontWeight={500}>
      {value || '—'}
    </Typography>
  </Box>
);

const StaffApplicationDetailDialog = ({ open, onClose, application, canRevealBank }) => {
  const [revealedBank, setRevealedBank] = useState(null);
  const [revealBank, { isLoading: isRevealing }] = useRevealStaffBankDetailsMutation();

  if (!application) return null;

  const statusMeta = APPLICATION_STATUS_META[application.status] || {
    label: application.status,
    color: 'default',
  };

  const handleToggleReveal = async () => {
    if (revealedBank) {
      setRevealedBank(null);
      return;
    }
    try {
      const res = await revealBank(application._id).unwrap();
      setRevealedBank(res?.data?.bankInfo || {});
    } catch (err) {
      toast.error(err?.data?.message || 'Only admins can reveal bank account details');
    }
  };

  const handlePrint = () => {
    const el = document.getElementById('dsj-printable-application');
    if (!el) return;
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <html>
        <head>
          <title>${application.applicationNumber} — ${application.applicantInfo?.fullLegalName || 'Application'}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #102A43; margin: 24px; }
            table { border-collapse: collapse; width: 100%; margin-top: 8px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 12px; text-align: left; }
            th { background: #e6f0f2; }
            @media print { body { margin: 10mm; } }
          </style>
        </head>
        <body>${el.innerHTML}</body>
      </html>
    `);
    win.document.close();
    setTimeout(() => win.print(), 300);
  };

  const ai = application.applicantInfo || {};
  const pd = application.positionDetails || {};
  const ex = application.experienceAndSkills || {};
  const pe = application.previousEmployment || {};
  const bi = application.bankInfo || {};
  const sig = application.signature || {};

  return (
    <Dialog open={open} onClose={() => { setRevealedBank(null); onClose(); }} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <span>{application.applicationNumber}</span>
          <Chip label={statusMeta.label} color={statusMeta.color} size="small" />
        </Stack>
        <Button variant="outlined" size="small" startIcon={<PrintIcon />} onClick={handlePrint}>
          Print / Save PDF
        </Button>
      </DialogTitle>
      <DialogContent dividers>
        <Box id="dsj-printable-application">
          {/* Header Banner */}
          <Box
            sx={{
              bgcolor: NAVY,
              color: '#fff',
              p: 2,
              borderRadius: 1,
              borderBottom: `4px solid ${TEAL}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                component="img"
                src={DSJ_LOGO_URL}
                alt="DSJ"
                sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: '#fff', p: 0.3 }}
              />
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  DSJ CONSTRUCTION &amp; SERVICES LLC
                </Typography>
                <Typography variant="caption" sx={{ color: '#D9E2EC' }}>
                  EMPLOYMENT APPLICATION — {application.applicationNumber}
                </Typography>
              </Box>
            </Stack>
            <Chip label="CONFIDENTIAL" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff' }} />
          </Box>

          {/* 01 */}
          <SectionBar num="01" title="APPLICANT INFORMATION" />
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}><Field label="Full Legal Name" value={ai.fullLegalName} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Preferred Name" value={ai.preferredName} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Phone" value={ai.phone} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Email" value={ai.email} /></Grid>
            <Grid item xs={12} sm={6}>
              <Field
                label="Address"
                value={[ai.streetAddress, ai.city, ai.state, ai.zipCode].filter(Boolean).join(', ')}
              />
            </Grid>
          </Grid>

          {/* 02 */}
          <SectionBar num="02" title="POSITION & EMPLOYMENT DETAILS" />
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" color="text.secondary" display="block">
                Position(s) of Interest
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                {(pd.positionsOfInterest || []).map((p) => (
                  <Chip key={p} size="small" label={labelForPosition(p)} color="primary" variant="outlined" />
                ))}
                {pd.otherPosition && <Chip size="small" label={pd.otherPosition} variant="outlined" />}
                {!(pd.positionsOfInterest?.length || pd.otherPosition) && <Typography variant="body2">—</Typography>}
              </Stack>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Field label="Preference" value={labelForEmploymentPreference(pd.employmentPreference)} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Field label="Earliest Start" value={pd.earliestStartDate ? formatDate(pd.earliestStartDate) : '—'} />
            </Grid>
            <Grid item xs={6} sm={4}>
              <Field
                label="Authorized to work in US"
                value={pd.legallyAuthorizedUS === true ? 'Yes' : pd.legallyAuthorizedUS === false ? 'No' : '—'}
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <Field
                label="Able to travel to sites"
                value={pd.ableToTravel === true ? 'Yes' : pd.ableToTravel === false ? 'No' : '—'}
              />
            </Grid>
          </Grid>

          {/* 03 */}
          <SectionBar num="03" title="WEEKLY AVAILABILITY" />
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#E6F0F2' }}>
                  <TableCell>Day</TableCell>
                  <TableCell align="center">Available</TableCell>
                  <TableCell>Start</TableCell>
                  <TableCell>End</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(application.weeklyAvailability || []).map((row) => (
                  <TableRow key={row.day}>
                    <TableCell>{row.day}</TableCell>
                    <TableCell align="center">{row.available ? '✓ Yes' : 'No'}</TableCell>
                    <TableCell>{row.available ? row.preferredStart || '—' : '—'}</TableCell>
                    <TableCell>{row.available ? row.preferredEnd || '—' : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {/* 04 */}
          <SectionBar num="04" title="EXPERIENCE & SKILLS" />
          <Grid container spacing={1.5}>
            <Grid item xs={6} sm={4}><Field label="Years Experience" value={ex.yearsOfExperience} /></Grid>
            <Grid item xs={6} sm={8}><Field label="Languages Spoken" value={ex.languagesSpoken} /></Grid>
            <Grid item xs={12}>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {(ex.cleaningSkills || []).map((s) => (
                  <Chip key={s} size="small" label={labelForSkill(s)} sx={{ bgcolor: '#E6F4F4', color: TEAL }} />
                ))}
              </Stack>
              {ex.additionalSkills && (
                <Typography variant="body2" sx={{ mt: 0.75 }}>
                  <strong>Other:</strong> {ex.additionalSkills}
                </Typography>
              )}
            </Grid>
            {application.resumeFile?.url && (
              <Grid item xs={12}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ResumeIcon />}
                  component={Link}
                  href={getFullUploadUrl(application.resumeFile.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Uploaded CV: {application.resumeFile.filename || 'Resume'}
                </Button>
              </Grid>
            )}
          </Grid>

          {/* 05 */}
          <SectionBar num="05" title="PREVIOUS EMPLOYMENT" />
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}><Field label="Most Recent Employer" value={pe.mostRecentEmployer} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Job Title / Duties" value={pe.jobTitleDuties} /></Grid>
            <Grid item xs={6}><Field label="Dates Employed" value={pe.datesEmployed} /></Grid>
            <Grid item xs={6}><Field label="Employer Phone" value={pe.employerPhone} /></Grid>
          </Grid>

          {/* 06 */}
          <SectionBar num="06" title="PROFESSIONAL REFERENCES" />
          <Grid container spacing={1.5}>
            {(application.references || []).map((r, i) => (
              <React.Fragment key={i}>
                <Grid item xs={7}><Field label={`Reference ${i + 1}`} value={r.nameAndRelationship} /></Grid>
                <Grid item xs={5}><Field label="Phone" value={r.phone} /></Grid>
              </React.Fragment>
            ))}
          </Grid>

          {/* 07 */}
          <SectionBar num="07" title="BANK INFORMATION — DIRECT DEPOSIT (ENCRYPTED)" />
          {!bi.hasBankInfo ? (
            <Typography variant="body2" color="text.secondary">
              Not provided (optional).
            </Typography>
          ) : (
            <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#FAFCFD' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <LockIcon fontSize="small" color="action" />
                  <Typography variant="caption" color="text.secondary">
                    {revealedBank ? 'Decrypted for Admin view' : 'Masked for security (AES-256 encrypted)'}
                  </Typography>
                </Stack>
                {canRevealBank && (
                  <Button
                    size="small"
                    startIcon={revealedBank ? <HideIcon /> : <RevealIcon />}
                    onClick={handleToggleReveal}
                    disabled={isRevealing}
                  >
                    {revealedBank ? 'Hide Numbers' : 'Reveal (Admin)'}
                  </Button>
                )}
              </Stack>
              <Grid container spacing={1.5}>
                <Grid item xs={6} sm={4}><Field label="Bank Name" value={revealedBank?.bankName || bi.bankName} /></Grid>
                <Grid item xs={6} sm={4}><Field label="Account Holder" value={revealedBank?.accountHolderName || bi.accountHolderName} /></Grid>
                <Grid item xs={12} sm={4}><Field label="Account Type" value={(revealedBank?.accountType || bi.accountType || '—').toUpperCase()} /></Grid>
                <Grid item xs={6}><Field label="Routing #" value={revealedBank ? revealedBank.routingNumber : bi.routingMasked} /></Grid>
                <Grid item xs={6}><Field label="Account #" value={revealedBank ? revealedBank.accountNumber : bi.accountMasked} /></Grid>
              </Grid>
            </Paper>
          )}

          {/* Signature */}
          <Divider sx={{ my: 2 }} />
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6}>
              <Field label="Signed Name" value={sig.typedName} />
              {sig.signatureDataUrl && (
                <Box
                  component="img"
                  src={sig.signatureDataUrl}
                  alt="Applicant signature"
                  sx={{ maxHeight: 70, mt: 1, border: '1px solid #cbd5e1', borderRadius: 1, p: 0.5, bgcolor: '#fff' }}
                />
              )}
            </Grid>
            <Grid item xs={6} sm={3}>
              <Field label="Signed Date" value={sig.signedDate ? formatDate(sig.signedDate) : '—'} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <Field label="Submitted" value={application.submittedAt ? formatDate(application.submittedAt) : 'Pending'} />
            </Grid>
          </Grid>

          {application.reviewNotes && (
            <Alert severity="info" sx={{ mt: 2 }}>
              <strong>Review Notes:</strong> {application.reviewNotes}
            </Alert>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { setRevealedBank(null); onClose(); }}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default StaffApplicationDetailDialog;
