import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import SignatureCanvas from 'react-signature-canvas';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  FormControlLabel,
  FormGroup,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  CheckCircle as CheckIcon,
  Clear as ClearIcon,
  Lock as LockIcon,
  UploadFile as UploadIcon,
} from '@mui/icons-material';
import {
  CLEANING_SKILL_OPTIONS,
  DSJ_LOGO_URL,
  EMPLOYMENT_PREFERENCE_OPTIONS,
  POSITION_OPTIONS,
  createEmptyWeeklyAvailability,
  getApiBaseUrl,
} from '../../components/staffApplications/staffApplicationConstants';

const NAVY = '#102A43';
const TEAL = '#0D7C7B';

const SectionHeader = ({ number, title, subtitle }) => (
  <Box sx={{ mt: 3.5, mb: 2 }}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        bgcolor: '#F0F4F8',
        borderRadius: 1.5,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          bgcolor: TEAL,
          color: '#fff',
          fontWeight: 700,
          fontSize: 14,
          px: 1.75,
          py: 1,
          minWidth: 46,
          textAlign: 'center',
        }}
      >
        {number}
      </Box>
      <Typography
        variant="subtitle1"
        sx={{ fontWeight: 700, color: NAVY, px: 2, letterSpacing: 0.4, fontSize: 14 }}
      >
        {title}
      </Typography>
    </Box>
    {subtitle && (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, px: 0.5 }}>
        {subtitle}
      </Typography>
    )}
  </Box>
);

const PublicStaffApplication = () => {
  const { token } = useParams();
  const sigRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [meta, setMeta] = useState(null);
  const [submittedInfo, setSubmittedInfo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [uploadingResume, setUploadingResume] = useState(false);

  const [applicantInfo, setApplicantInfo] = useState({
    fullLegalName: '',
    preferredName: '',
    phone: '',
    email: '',
    streetAddress: '',
    city: '',
    state: '',
    zipCode: '',
  });

  const [positionDetails, setPositionDetails] = useState({
    positionsOfInterest: [],
    otherPosition: '',
    employmentPreference: '',
    legallyAuthorizedUS: '',
    ableToTravel: '',
    earliestStartDate: '',
  });

  const [weeklyAvailability, setWeeklyAvailability] = useState(createEmptyWeeklyAvailability());

  const [experienceAndSkills, setExperienceAndSkills] = useState({
    yearsOfExperience: '',
    languagesSpoken: '',
    cleaningSkills: [],
    additionalSkills: '',
  });

  const [previousEmployment, setPreviousEmployment] = useState({
    mostRecentEmployer: '',
    jobTitleDuties: '',
    datesEmployed: '',
    employerPhone: '',
  });

  const [references, setReferences] = useState([
    { nameAndRelationship: '', phone: '' },
    { nameAndRelationship: '', phone: '' },
  ]);

  const [bankInfo, setBankInfo] = useState({
    bankName: '',
    accountHolderName: '',
    routingNumber: '',
    accountNumber: '',
    accountType: '',
    authorized: false,
  });

  const [signature, setSignature] = useState({
    typedName: '',
    signedDate: new Date().toISOString().split('T')[0],
  });

  const [resumeFile, setResumeFile] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`${getApiBaseUrl()}/staff-applications/public/${token}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message || 'Unable to load application link.');
        const app = json?.data?.application;
        if (!active || !app) return;

        setMeta(app);
        if (app.alreadySubmitted) {
          setSubmittedInfo({
            applicationNumber: app.applicationNumber,
            submittedAt: app.submittedAt,
          });
          return;
        }
        if (app.applicantInfo) {
          setApplicantInfo((prev) => ({ ...prev, ...app.applicantInfo }));
        }
        if (app.resumeFile?.url) {
          setResumeFile(app.resumeFile);
        }
      } catch (err) {
        if (active) setLoadError(err?.message || 'Invalid or expired application link.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const toggleArrayValue = (arr, val) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleAvailabilityChange = (idx, field, value) => {
    setWeeklyAvailability((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleReferenceChange = (idx, field, value) => {
    setReferences((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  const handleResumeUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setSubmitError('');
    try {
      const fd = new FormData();
      fd.append('resume', file);
      const res = await fetch(`${getApiBaseUrl()}/staff-applications/public/${token}/resume`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'CV upload failed');
      setResumeFile(json?.data?.resumeFile || null);
    } catch (err) {
      setSubmitError(err?.message || 'Could not upload CV / Resume file.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!applicantInfo.fullLegalName.trim()) {
      setSubmitError('Please enter your full legal name.');
      return;
    }
    if (!applicantInfo.phone.trim()) {
      setSubmitError('Please enter your phone number.');
      return;
    }

    const drawnSignature =
      sigRef.current && !sigRef.current.isEmpty()
        ? sigRef.current.toDataURL('image/png')
        : '';

    if (!signature.typedName.trim() && !drawnSignature) {
      setSubmitError('Please sign (draw or type your full name) before submitting.');
      return;
    }

    if (
      (bankInfo.routingNumber.trim() || bankInfo.accountNumber.trim()) &&
      !bankInfo.authorized
    ) {
      setSubmitError('Please check the direct deposit authorization box if providing bank details.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/staff-applications/public/${token}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantInfo,
          positionDetails: {
            ...positionDetails,
            legallyAuthorizedUS:
              positionDetails.legallyAuthorizedUS === ''
                ? null
                : positionDetails.legallyAuthorizedUS === 'yes',
            ableToTravel:
              positionDetails.ableToTravel === ''
                ? null
                : positionDetails.ableToTravel === 'yes',
          },
          weeklyAvailability,
          experienceAndSkills,
          previousEmployment,
          references,
          bankInfo:
            bankInfo.bankName.trim() ||
            bankInfo.routingNumber.trim() ||
            bankInfo.accountNumber.trim()
              ? bankInfo
              : undefined,
          signature: {
            typedName: signature.typedName.trim(),
            signatureDataUrl: drawnSignature,
            signedDate: signature.signedDate || new Date().toISOString(),
          },
          resumeFile: resumeFile || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Submission failed.');
      setSubmittedInfo({
        applicationNumber: json?.data?.applicationNumber || meta?.applicationNumber,
        submittedAt: json?.data?.submittedAt || new Date().toISOString(),
      });
    } catch (err) {
      setSubmitError(err?.message || 'Could not submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#EFF3F6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress sx={{ color: TEAL }} />
      </Box>
    );
  }

  if (loadError) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#EFF3F6', py: 8 }}>
        <Container maxWidth="sm">
          <Paper sx={{ p: 4, textAlign: 'center', borderTop: `6px solid ${NAVY}` }}>
            <Typography variant="h5" fontWeight={700} color={NAVY} gutterBottom>
              Link Unavailable
            </Typography>
            <Alert severity="error" sx={{ mb: 2 }}>
              {loadError}
            </Alert>
            <Typography variant="body2" color="text.secondary">
              Please contact DSJ Construction &amp; Services LLC to request a new application link.
            </Typography>
          </Paper>
        </Container>
      </Box>
    );
  }

  if (submittedInfo) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#EFF3F6', py: 8 }}>
        <Container maxWidth="sm">
          <Paper sx={{ p: 4, textAlign: 'center', borderTop: `6px solid ${TEAL}` }}>
            <CheckIcon sx={{ fontSize: 64, color: TEAL, mb: 1.5 }} />
            <Typography variant="h4" fontWeight={700} color={NAVY} gutterBottom>
              Application Received
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              Thank you for completing your employment application with{' '}
              <strong>DSJ Construction &amp; Services LLC</strong>. Our team will review your information and contact you soon.
            </Typography>
            {submittedInfo.applicationNumber && (
              <Chip
                label={`Reference #: ${submittedInfo.applicationNumber}`}
                sx={{ bgcolor: '#E6F4F4', color: TEAL, fontWeight: 700, mb: 1 }}
              />
            )}
          </Paper>
        </Container>
      </Box>
    );
  }

  const headerTitle =
    meta?.applicationType === 'construction'
      ? 'CONSTRUCTION STAFF EMPLOYMENT APPLICATION'
      : meta?.applicationType === 'general'
      ? 'EMPLOYMENT APPLICATION'
      : 'CLEANING STAFF EMPLOYMENT APPLICATION';

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#E9EEF2', py: { xs: 2, md: 4 }, px: 1 }}>
      <Container maxWidth="md" disableGutters>
        <Paper elevation={3} sx={{ overflow: 'hidden', borderRadius: 2 }}>
          {/* DSJ Navy + Teal Header matching PDF */}
          <Box
            sx={{
              bgcolor: NAVY,
              color: '#fff',
              px: { xs: 2.5, sm: 4 },
              py: 2.75,
              borderBottom: `6px solid ${TEAL}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 2,
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center">
              <Box
                component="img"
                src={DSJ_LOGO_URL}
                alt="DSJ Logo"
                sx={{
                  width: 58,
                  height: 58,
                  borderRadius: '50%',
                  bgcolor: '#fff',
                  objectFit: 'contain',
                  p: 0.4,
                }}
              />
              <Box>
                <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: 0.5, lineHeight: 1.2 }}>
                  DSJ CONSTRUCTION &amp; SERVICES LLC
                </Typography>
                <Typography variant="body2" sx={{ color: '#D9E2EC', letterSpacing: 0.6, mt: 0.25 }}>
                  {headerTitle}
                </Typography>
              </Box>
            </Stack>
            <Chip
              label="CONFIDENTIAL"
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.14)',
                color: '#fff',
                fontWeight: 600,
                letterSpacing: 1,
              }}
            />
          </Box>

          <Box component="form" onSubmit={handleSubmit} sx={{ px: { xs: 2, sm: 4 }, py: 3 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Please complete all relevant fields using clear, accurate information.
              {meta?.applicationNumber ? ` (Ref: ${meta.applicationNumber})` : ''}
            </Typography>

            {submitError && (
              <Alert severity="error" sx={{ my: 2 }} onClose={() => setSubmitError('')}>
                {submitError}
              </Alert>
            )}

            {/* 01 APPLICANT INFORMATION */}
            <SectionHeader number="01" title="APPLICANT INFORMATION" />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={7}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="Full legal name"
                  value={applicantInfo.fullLegalName}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, fullLegalName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={5}>
                <TextField
                  fullWidth
                  size="small"
                  label="Preferred name (optional)"
                  value={applicantInfo.preferredName}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, preferredName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="Phone number"
                  value={applicantInfo.phone}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  type="email"
                  label="Email address"
                  value={applicantInfo.email}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, email: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  label="Street address"
                  value={applicantInfo.streetAddress}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, streetAddress: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="City"
                  value={applicantInfo.city}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, city: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="State"
                  value={applicantInfo.state}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, state: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="ZIP code"
                  value={applicantInfo.zipCode}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, zipCode: e.target.value })}
                />
              </Grid>
            </Grid>

            {/* 02 POSITION & EMPLOYMENT DETAILS */}
            <SectionHeader number="02" title="POSITION & EMPLOYMENT DETAILS" />
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              Position(s) of interest
            </Typography>
            <FormGroup row sx={{ mb: 1.5 }}>
              {POSITION_OPTIONS.map((opt) => (
                <FormControlLabel
                  key={opt.value}
                  control={
                    <Checkbox
                      size="small"
                      checked={positionDetails.positionsOfInterest.includes(opt.value)}
                      onChange={() =>
                        setPositionDetails((prev) => ({
                          ...prev,
                          positionsOfInterest: toggleArrayValue(prev.positionsOfInterest, opt.value),
                        }))
                      }
                    />
                  }
                  label={opt.label}
                />
              ))}
            </FormGroup>
            <Grid container spacing={2} sx={{ mb: 1.5 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Other position (optional)"
                  placeholder="e.g., Painter, Drywall, Handyman"
                  value={positionDetails.otherPosition}
                  onChange={(e) => setPositionDetails({ ...positionDetails, otherPosition: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Earliest available start date"
                  InputLabelProps={{ shrink: true }}
                  value={positionDetails.earliestStartDate}
                  onChange={(e) => setPositionDetails({ ...positionDetails, earliestStartDate: e.target.value })}
                />
              </Grid>
            </Grid>

            <Typography variant="caption" fontWeight={600} color="text.secondary">
              Employment preference
            </Typography>
            <RadioGroup
              row
              value={positionDetails.employmentPreference}
              onChange={(e) => setPositionDetails({ ...positionDetails, employmentPreference: e.target.value })}
              sx={{ mb: 1.5 }}
            >
              {EMPLOYMENT_PREFERENCE_OPTIONS.map((opt) => (
                <FormControlLabel key={opt.value} value={opt.value} control={<Radio size="small" />} label={opt.label} />
              ))}
            </RadioGroup>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" fontWeight={500}>
                  Legally authorized to work in the United States?
                </Typography>
                <RadioGroup
                  row
                  value={positionDetails.legallyAuthorizedUS}
                  onChange={(e) => setPositionDetails({ ...positionDetails, legallyAuthorizedUS: e.target.value })}
                >
                  <FormControlLabel value="yes" control={<Radio size="small" />} label="Yes" />
                  <FormControlLabel value="no" control={<Radio size="small" />} label="No" />
                </RadioGroup>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" fontWeight={500}>
                  Able to travel to assigned work locations?
                </Typography>
                <RadioGroup
                  row
                  value={positionDetails.ableToTravel}
                  onChange={(e) => setPositionDetails({ ...positionDetails, ableToTravel: e.target.value })}
                >
                  <FormControlLabel value="yes" control={<Radio size="small" />} label="Yes" />
                  <FormControlLabel value="no" control={<Radio size="small" />} label="No" />
                </RadioGroup>
              </Grid>
            </Grid>

            {/* 03 WEEKLY AVAILABILITY */}
            <SectionHeader
              number="03"
              title="WEEKLY AVAILABILITY"
              subtitle="Select the days you are available and enter preferred working hours."
            />
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#E6F0F2' }}>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>DAY</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700, color: NAVY }}>AVAILABLE</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>PREFERRED START</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>PREFERRED END</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {weeklyAvailability.map((row, idx) => (
                    <TableRow key={row.day} hover>
                      <TableCell sx={{ fontWeight: 500 }}>{row.day}</TableCell>
                      <TableCell align="center">
                        <Checkbox
                          size="small"
                          checked={Boolean(row.available)}
                          onChange={(e) => handleAvailabilityChange(idx, 'available', e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          type="time"
                          disabled={!row.available}
                          value={row.preferredStart}
                          onChange={(e) => handleAvailabilityChange(idx, 'preferredStart', e.target.value)}
                          fullWidth
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          type="time"
                          disabled={!row.available}
                          value={row.preferredEnd}
                          onChange={(e) => handleAvailabilityChange(idx, 'preferredEnd', e.target.value)}
                          fullWidth
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {/* 04 CLEANING EXPERIENCE & SKILLS */}
            <SectionHeader
              number="04"
              title="CLEANING EXPERIENCE & SKILLS"
              subtitle="Cleaning experience, references and optional payroll setup."
            />
            <Grid container spacing={2} sx={{ mb: 1.5 }}>
              <Grid item xs={12} sm={5}>
                <TextField
                  fullWidth
                  size="small"
                  label="Years of professional cleaning experience"
                  value={experienceAndSkills.yearsOfExperience}
                  onChange={(e) =>
                    setExperienceAndSkills({ ...experienceAndSkills, yearsOfExperience: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={7}>
                <TextField
                  fullWidth
                  size="small"
                  label="Languages spoken (optional)"
                  placeholder="e.g., English, Spanish"
                  value={experienceAndSkills.languagesSpoken}
                  onChange={(e) =>
                    setExperienceAndSkills({ ...experienceAndSkills, languagesSpoken: e.target.value })
                  }
                />
              </Grid>
            </Grid>
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              Types of cleaning work you have performed (select all that apply)
            </Typography>
            <Grid container sx={{ mt: 0.25, mb: 1.5 }}>
              {CLEANING_SKILL_OPTIONS.map((skill) => (
                <Grid item xs={12} sm={4} key={skill.value}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={experienceAndSkills.cleaningSkills.includes(skill.value)}
                        onChange={() =>
                          setExperienceAndSkills((prev) => ({
                            ...prev,
                            cleaningSkills: toggleArrayValue(prev.cleaningSkills, skill.value),
                          }))
                        }
                      />
                    }
                    label={<Typography variant="body2">{skill.label}</Typography>}
                  />
                </Grid>
              ))}
            </Grid>
            <TextField
              fullWidth
              size="small"
              label="Additional skills / certifications (optional)"
              value={experienceAndSkills.additionalSkills}
              onChange={(e) =>
                setExperienceAndSkills({ ...experienceAndSkills, additionalSkills: e.target.value })
              }
            />

            {/* Optional CV / Resume Upload */}
            <Box sx={{ mt: 2 }}>
              <Button
                variant="outlined"
                component="label"
                startIcon={uploadingResume ? <CircularProgress size={16} /> : <UploadIcon />}
                disabled={uploadingResume}
                sx={{ borderColor: TEAL, color: TEAL }}
              >
                {uploadingResume
                  ? 'Uploading CV...'
                  : resumeFile?.filename
                  ? `CV Attached: ${resumeFile.filename}`
                  : 'Upload CV / Resume File (Optional — PDF, Word, Image)'}
                <input
                  type="file"
                  hidden
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                  onChange={handleResumeUpload}
                />
              </Button>
            </Box>

            {/* 05 PREVIOUS EMPLOYMENT */}
            <SectionHeader number="05" title="PREVIOUS EMPLOYMENT" />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Most recent employer / company"
                  value={previousEmployment.mostRecentEmployer}
                  onChange={(e) =>
                    setPreviousEmployment({ ...previousEmployment, mostRecentEmployer: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Job title / duties"
                  value={previousEmployment.jobTitleDuties}
                  onChange={(e) =>
                    setPreviousEmployment({ ...previousEmployment, jobTitleDuties: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Dates employed (month / year)"
                  placeholder="e.g., 03/2023 – 10/2026"
                  value={previousEmployment.datesEmployed}
                  onChange={(e) =>
                    setPreviousEmployment({ ...previousEmployment, datesEmployed: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Employer phone (optional)"
                  value={previousEmployment.employerPhone}
                  onChange={(e) =>
                    setPreviousEmployment({ ...previousEmployment, employerPhone: e.target.value })
                  }
                />
              </Grid>
            </Grid>

            {/* 06 PROFESSIONAL REFERENCES */}
            <SectionHeader number="06" title="PROFESSIONAL REFERENCES" />
            <Grid container spacing={2}>
              {references.map((ref, idx) => (
                <React.Fragment key={idx}>
                  <Grid item xs={12} sm={7}>
                    <TextField
                      fullWidth
                      size="small"
                      label={`Reference ${idx + 1} - name / relationship`}
                      value={ref.nameAndRelationship}
                      onChange={(e) => handleReferenceChange(idx, 'nameAndRelationship', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={5}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Phone number"
                      value={ref.phone}
                      onChange={(e) => handleReferenceChange(idx, 'phone', e.target.value)}
                    />
                  </Grid>
                </React.Fragment>
              ))}
            </Grid>

            {/* 07 BANK INFORMATION - DIRECT DEPOSIT (OPTIONAL) */}
            <SectionHeader
              number="07"
              title="BANK INFORMATION - DIRECT DEPOSIT (OPTIONAL)"
              subtitle="Complete only for payroll enrollment after hiring. Bank numbers are encrypted and restricted to DSJ administrators."
            />
            <Alert icon={<LockIcon fontSize="small" />} severity="info" sx={{ mb: 2 }}>
              Your banking details are encrypted at rest and never sent via ordinary email. Leave blank if you prefer to provide them after hiring.
            </Alert>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Bank name"
                  value={bankInfo.bankName}
                  onChange={(e) => setBankInfo({ ...bankInfo, bankName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Account holder name"
                  value={bankInfo.accountHolderName}
                  onChange={(e) => setBankInfo({ ...bankInfo, accountHolderName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Routing number (9 digits)"
                  inputProps={{ maxLength: 9 }}
                  value={bankInfo.routingNumber}
                  onChange={(e) => setBankInfo({ ...bankInfo, routingNumber: e.target.value.replace(/\D/g, '') })}
                />
              </Grid>
              <Grid item xs={12} sm={5}>
                <TextField
                  fullWidth
                  size="small"
                  label="Account number"
                  type="password"
                  value={bankInfo.accountNumber}
                  onChange={(e) => setBankInfo({ ...bankInfo, accountNumber: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Account type</InputLabel>
                  <Select
                    label="Account type"
                    value={bankInfo.accountType}
                    onChange={(e) => setBankInfo({ ...bankInfo, accountType: e.target.value })}
                  >
                    <MenuItem value="">Select...</MenuItem>
                    <MenuItem value="checking">Checking</MenuItem>
                    <MenuItem value="savings">Savings</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            <FormControlLabel
              sx={{ mt: 1 }}
              control={
                <Checkbox
                  size="small"
                  checked={bankInfo.authorized}
                  onChange={(e) => setBankInfo({ ...bankInfo, authorized: e.target.checked })}
                />
              }
              label={
                <Typography variant="caption" color="text.secondary">
                  I authorize DSJ Construction &amp; Services LLC to deposit payroll to the account listed above and to correct erroneous deposits as permitted by law. I may revoke this authorization in writing.
                </Typography>
              }
            />

            {/* Signature & Certification */}
            <Paper variant="outlined" sx={{ p: 2, mt: 3, bgcolor: '#FAFCFD' }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={8}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Applicant signature (typed full name)"
                    value={signature.typedName}
                    onChange={(e) => setSignature({ ...signature, typedName: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Date"
                    InputLabelProps={{ shrink: true }}
                    value={signature.signedDate}
                    onChange={(e) => setSignature({ ...signature, signedDate: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                    <Typography variant="caption" color="text.secondary">
                      Handwritten signature (optional — sign with finger or mouse)
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<ClearIcon fontSize="small" />}
                      onClick={() => sigRef.current?.clear()}
                    >
                      Clear
                    </Button>
                  </Stack>
                  <Box
                    sx={{
                      border: '1px dashed #9FB3C8',
                      borderRadius: 1,
                      bgcolor: '#fff',
                      height: 110,
                      overflow: 'hidden',
                    }}
                  >
                    <SignatureCanvas
                      ref={sigRef}
                      penColor={NAVY}
                      canvasProps={{ style: { width: '100%', height: '110px' } }}
                    />
                  </Box>
                </Grid>
              </Grid>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                By signing, I certify that the information I provided is accurate to the best of my knowledge.
              </Typography>
            </Paper>

            <Box sx={{ mt: 3, textAlign: 'center' }}>
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting || uploadingResume}
                sx={{
                  bgcolor: TEAL,
                  '&:hover': { bgcolor: '#0A6463' },
                  px: 5,
                  py: 1.25,
                  fontWeight: 700,
                }}
              >
                {submitting ? 'Submitting Application...' : 'Submit Application'}
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
                DSJ is an equal opportunity employer. Employment is based on job-related qualifications.
              </Typography>
            </Box>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
};

export default PublicStaffApplication;
