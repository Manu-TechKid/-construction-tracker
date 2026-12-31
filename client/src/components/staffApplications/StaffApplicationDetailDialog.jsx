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
  DSJ_FOOTER_TEXT,
  DSJ_LOGO_URL,
  MARYLAND_LIE_DETECTOR_NOTICE,
  formatBool,
  getFullUploadUrl,
  labelForEmploymentPreference,
  labelForPosition,
  labelForSkill,
} from './staffApplicationConstants';

const NAVY = '#17304B';
const TEAL = '#0D7C82';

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
    <Typography variant="caption" sx={{ fontWeight: 700, color: NAVY, px: 1.5, letterSpacing: 0.5, textTransform: 'uppercase' }}>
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
            body { font-family: Arial, sans-serif; color: #17304B; margin: 24px; font-size: 12px; }
            table { border-collapse: collapse; width: 100%; margin-top: 8px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 8px; font-size: 11px; text-align: left; }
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
  const employers =
    Array.isArray(application.employmentHistory) &&
    application.employmentHistory.some((e) => e.company || e.jobTitle)
      ? application.employmentHistory.filter((e) => e.company || e.jobTitle)
      : application.previousEmployment?.mostRecentEmployer
      ? [
          {
            company: application.previousEmployment.mostRecentEmployer,
            jobTitle: application.previousEmployment.jobTitleDuties,
            fromMonth: application.previousEmployment.datesEmployed,
            toMonth: '',
            employerPhone: application.previousEmployment.employerPhone,
            reasonForLeaving: '',
            mainDuties: '',
          },
        ]
      : [];
  const bi = application.bankInfo || {};
  const sig = application.signature || {};
  const ec = application.emergencyContact || {};
  const office = application.officeUse || {};
  const employmentTypesText =
    pd.employmentTypes?.length > 0
      ? pd.employmentTypes.join(', ')
      : labelForEmploymentPreference(pd.employmentPreference);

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
                  DSJ Construction &amp; Services LLC
                </Typography>
                <Typography variant="caption" sx={{ color: '#D9E2EC' }}>
                  Employment Application: Construction, Maintenance, Repairs, Painting and Cleaning
                </Typography>
              </Box>
            </Stack>
            <Chip label="CONFIDENTIAL" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff' }} />
          </Box>

          {/* 01 */}
          <SectionBar num="01" title="Personal information" />
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}><Field label="Full Legal Name" value={ai.fullLegalName} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Preferred Name" value={ai.preferredName} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Contact Method" value={ai.preferredContactMethod} /></Grid>
            <Grid item xs={6} sm={4}><Field label="Mobile Phone" value={ai.phone} /></Grid>
            <Grid item xs={6} sm={4}><Field label="Alternate Phone" value={ai.altPhone} /></Grid>
            <Grid item xs={12} sm={4}><Field label="Email" value={ai.email} /></Grid>
            <Grid item xs={12}>
              <Field
                label="Address"
                value={[ai.streetAddress, ai.city, ai.state, ai.zipCode].filter(Boolean).join(', ')}
              />
            </Grid>
            <Grid item xs={4}><Field label="At least 18 yrs old?" value={formatBool(ai.over18)} /></Grid>
            <Grid item xs={4}><Field label="Authorized to work in US?" value={formatBool(ai.legallyAuthorizedUS ?? pd.legallyAuthorizedUS)} /></Grid>
            <Grid item xs={4}><Field label="Needs visa sponsorship?" value={formatBool(ai.needsSponsorship)} /></Grid>
          </Grid>

          {/* 02 */}
          <SectionBar num="02" title="Position and employment details" />
          <Grid container spacing={1.5}>
            <Grid item xs={12}>
              <Typography variant="caption" color="text.secondary" display="block">
                Position(s) of Interest
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                {(pd.positionsOfInterest || []).map((p) => (
                  <Chip key={p} size="small" label={labelForPosition(p)} color="primary" variant="outlined" />
                ))}
                {pd.otherPosition && <Chip size="small" label={`Other: ${pd.otherPosition}`} variant="outlined" />}
                {!(pd.positionsOfInterest?.length || pd.otherPosition) && <Typography variant="body2">—</Typography>}
              </Stack>
            </Grid>
            <Grid item xs={6} sm={3}><Field label="Employment Type" value={employmentTypesText} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Pay Schedule" value={pd.paySchedule} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Desired Pay Rate" value={pd.desiredPayRate} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Earliest Start" value={pd.earliestStartDate ? formatDate(pd.earliestStartDate) : '—'} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Travel to sites?" value={formatBool(pd.ableToTravel)} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Willing for overtime?" value={formatBool(pd.willingToWorkOvertime)} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Reliable transport?" value={formatBool(pd.reliableTransportation)} /></Grid>
            <Grid item xs={6} sm={3}><Field label="Driver's license?" value={formatBool(pd.validDriversLicense)} /></Grid>
            <Grid item xs={12}><Field label="Can perform essential duties?" value={formatBool(pd.canPerformEssentialDuties)} /></Grid>
          </Grid>

          {/* 03 */}
          <SectionBar num="03" title="Weekly availability" />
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
          <SectionBar num="04" title="Experience and skills" />
          <Grid container spacing={1.5}>
            <Grid item xs={6} sm={4}><Field label="Prev. Construction Exp.?" value={formatBool(ex.hasConstructionExperience)} /></Grid>
            <Grid item xs={6} sm={4}><Field label="Construction Years" value={ex.yearsConstruction || '—'} /></Grid>
            <Grid item xs={6} sm={4}><Field label="Cleaning Years" value={ex.yearsCleaning || ex.yearsOfExperience || '—'} /></Grid>

            {(ex.cleaningSkills || []).length > 0 && (
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary" display="block">Cleaning Skills</Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                  {ex.cleaningSkills.map((s) => (
                    <Chip key={s} size="small" label={labelForSkill(s)} sx={{ bgcolor: '#E6F4F4', color: TEAL }} />
                  ))}
                </Stack>
              </Grid>
            )}

            {(ex.tradeSkills || []).length > 0 && (
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary" display="block">Construction &amp; Maintenance Skills</Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                  {ex.tradeSkills.map((s) => (
                    <Chip key={s} size="small" label={s} color="primary" variant="outlined" />
                  ))}
                </Stack>
              </Grid>
            )}

            {(ex.certifications || []).length > 0 && (
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary" display="block">Safety Training &amp; Certifications</Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                  {ex.certifications.map((c) => (
                    <Chip key={c} size="small" label={c} color="success" variant="outlined" />
                  ))}
                </Stack>
              </Grid>
            )}

            <Grid item xs={12} sm={6}><Field label="Languages Spoken" value={ex.languagesSpoken} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Other Skills / Licenses" value={ex.additionalSkills} /></Grid>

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
          <SectionBar num="05" title="Employment history" />
          {employers.length === 0 ? (
            <Typography variant="body2" color="text.secondary">None provided.</Typography>
          ) : (
            <Stack spacing={1.5}>
              {employers.map((emp, idx) => (
                <Paper key={idx} variant="outlined" sx={{ p: 1.5 }}>
                  <Typography variant="caption" fontWeight={700} sx={{ color: TEAL }}>
                    {idx === 0 ? 'Most recent employer' : 'Previous employer'}
                  </Typography>
                  <Grid container spacing={1} sx={{ mt: 0.25 }}>
                    <Grid item xs={6} sm={4}><Field label="Company / Project" value={emp.company} /></Grid>
                    <Grid item xs={6} sm={4}><Field label="Job Title" value={emp.jobTitle} /></Grid>
                    <Grid item xs={6} sm={4}><Field label="Dates" value={[emp.fromMonth, emp.toMonth].filter(Boolean).join(' – ')} /></Grid>
                    <Grid item xs={6} sm={4}><Field label="Phone" value={emp.employerPhone} /></Grid>
                    <Grid item xs={6} sm={8}><Field label="Reason for leaving" value={emp.reasonForLeaving} /></Grid>
                    {emp.mainDuties && (
                      <Grid item xs={12}><Field label="Main duties" value={emp.mainDuties} /></Grid>
                    )}
                  </Grid>
                </Paper>
              ))}
            </Stack>
          )}

          {/* 06 */}
          <SectionBar num="06" title="References and emergency contact" />
          <Grid container spacing={1.5}>
            {(application.references || []).map((r, i) => (
              <React.Fragment key={i}>
                <Grid item xs={7}>
                  <Field
                    label={`Reference ${i + 1}`}
                    value={r.name ? `${r.name}${r.relationship ? ` (${r.relationship})` : ''}` : r.nameAndRelationship}
                  />
                </Grid>
                <Grid item xs={5}><Field label="Phone" value={r.phone} /></Grid>
              </React.Fragment>
            ))}
            <Grid item xs={7}><Field label="Emergency Contact" value={ec.name} /></Grid>
            <Grid item xs={5}><Field label="Emergency Phone" value={ec.phone} /></Grid>
            <Grid item xs={12}><Field label="How did you hear about us?" value={application.referralSource} /></Grid>
          </Grid>

          {/* 07 */}
          <SectionBar num="07" title="Declaration and signature" />
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mb: 1.5, borderLeft: `3px solid ${TEAL}`, pl: 1 }}>
            {MARYLAND_LIE_DETECTOR_NOTICE}
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={8}><Field label="Lie Detector Notice Signature" value={sig.lieDetectorSignatureName} /></Grid>
            <Grid item xs={4}><Field label="Date" value={sig.lieDetectorSignatureDate ? formatDate(sig.lieDetectorSignatureDate) : '—'} /></Grid>
            <Grid item xs={8}>
              <Field label="Applicant Signature" value={sig.typedName} />
              {sig.signatureDataUrl && (
                <Box
                  component="img"
                  src={sig.signatureDataUrl}
                  alt="Applicant signature"
                  sx={{ maxHeight: 65, mt: 1, border: '1px solid #cbd5e1', borderRadius: 1, p: 0.5, bgcolor: '#fff' }}
                />
              )}
            </Grid>
            <Grid item xs={4}>
              <Field label="Signed Date" value={sig.signedDate ? formatDate(sig.signedDate) : '—'} />
              <Field label="Electronic Consent" value={sig.consentAccepted ? 'Agreed' : '—'} />
            </Grid>
          </Grid>

          {/* Legacy Bank Info — ONLY rendered if an older record actually stored encrypted details */}
          {bi.hasBankInfo && (
            <>
              <SectionBar num="LEGACY" title="Direct deposit on file (encrypted)" />
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#FAFCFD' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <LockIcon fontSize="small" color="action" />
                    <Typography variant="caption" color="text.secondary">
                      {revealedBank ? 'Decrypted for Admin view' : 'Masked (AES-256 encrypted)'}
                    </Typography>
                  </Stack>
                  {canRevealBank && (
                    <Button
                      size="small"
                      startIcon={revealedBank ? <HideIcon /> : <RevealIcon />}
                      onClick={handleToggleReveal}
                      disabled={isRevealing}
                    >
                      {revealedBank ? 'Hide' : 'Reveal (Admin)'}
                    </Button>
                  )}
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid item xs={4}><Field label="Bank" value={revealedBank?.bankName || bi.bankName} /></Grid>
                  <Grid item xs={4}><Field label="Holder" value={revealedBank?.accountHolderName || bi.accountHolderName} /></Grid>
                  <Grid item xs={4}><Field label="Type" value={(revealedBank?.accountType || bi.accountType || '—').toUpperCase()} /></Grid>
                  <Grid item xs={6}><Field label="Routing #" value={revealedBank ? revealedBank.routingNumber : bi.routingMasked} /></Grid>
                  <Grid item xs={6}><Field label="Account #" value={revealedBank ? revealedBank.accountNumber : bi.accountMasked} /></Grid>
                </Grid>
              </Paper>
            </>
          )}

          {/* For Office Use Only */}
          <SectionBar num="HR" title="For office use only" />
          <Grid container spacing={1.5}>
            <Grid item xs={6} sm={4}><Field label="Application Ref #" value={application.applicationNumber} /></Grid>
            <Grid item xs={6} sm={4}><Field label="Received By" value={office.receivedBy || application.reviewedBy?.name} /></Grid>
            <Grid item xs={12} sm={4}><Field label="Submitted" value={application.submittedAt ? formatDate(application.submittedAt) : 'Pending'} /></Grid>
            <Grid item xs={12}><Field label="Remarks" value={office.remarks || application.reviewNotes} /></Grid>
          </Grid>

          {application.internalNotes && (
            <Alert severity="info" sx={{ mt: 2 }}>
              <strong>Internal Notes:</strong> {application.internalNotes}
            </Alert>
          )}

          <Divider sx={{ my: 2 }} />
          <Typography variant="caption" color="text.secondary" align="center" display="block">
            {DSJ_FOOTER_TEXT}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { setRevealedBank(null); onClose(); }}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default StaffApplicationDetailDialog;
