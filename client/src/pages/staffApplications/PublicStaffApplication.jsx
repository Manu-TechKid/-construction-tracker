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
  FormControlLabel,
  FormGroup,
  Grid,
  Paper,
  Radio,
  RadioGroup,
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
  Print as PrintIcon,
  UploadFile as UploadIcon,
} from '@mui/icons-material';
import {
  CERTIFICATION_OPTIONS,
  CLEANING_POSITION_OPTIONS,
  CLEANING_SKILL_OPTIONS,
  CONSTRUCTION_POSITION_OPTIONS,
  CONTACT_METHOD_OPTIONS,
  DSJ_FOOTER_TEXT,
  DSJ_LOGO_URL,
  EMPLOYMENT_TYPE_OPTIONS,
  MARYLAND_LIE_DETECTOR_NOTICE,
  PAY_SCHEDULE_OPTIONS,
  TRADE_SKILL_OPTIONS,
  createEmptyEmployer,
  createEmptyWeeklyAvailability,
  getApiBaseUrl,
} from '../../components/staffApplications/staffApplicationConstants';

const NAVY = '#17304B';
const TEAL = '#0D7C82';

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
        sx={{ fontWeight: 700, color: NAVY, px: 2, letterSpacing: 0.4, fontSize: 14, textTransform: 'uppercase' }}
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

const YesNoGroup = ({ label, required, value, onChange }) => (
  <Box>
    <Typography variant="body2" fontWeight={600} sx={{ mb: 0.25 }}>
      {label} {required && <Box component="span" sx={{ color: '#b3261e' }}>*</Box>}
    </Typography>
    <RadioGroup row value={value} onChange={(e) => onChange(e.target.value)}>
      <FormControlLabel value="yes" control={<Radio size="small" sx={{ '&.Mui-checked': { color: TEAL } }} />} label="Yes" />
      <FormControlLabel value="no" control={<Radio size="small" sx={{ '&.Mui-checked': { color: TEAL } }} />} label="No" />
    </RadioGroup>
  </Box>
);

const toYesNo = (v) => (v === true ? 'yes' : v === false ? 'no' : '');
const fromYesNo = (v) => (v === 'yes' ? true : v === 'no' ? false : null);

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
    altPhone: '',
    email: '',
    streetAddress: '',
    city: '',
    state: '',
    zipCode: '',
    preferredContactMethod: '',
    over18: '',
    legallyAuthorizedUS: '',
    needsSponsorship: '',
  });

  const [positionDetails, setPositionDetails] = useState({
    positionsOfInterest: [],
    otherPosition: '',
    employmentTypes: [],
    paySchedule: '',
    desiredPayRate: '',
    earliestStartDate: '',
    ableToTravel: '',
    willingToWorkOvertime: '',
    reliableTransportation: '',
    validDriversLicense: '',
    canPerformEssentialDuties: '',
  });

  const [weeklyAvailability, setWeeklyAvailability] = useState(createEmptyWeeklyAvailability());

  const [experienceAndSkills, setExperienceAndSkills] = useState({
    hasConstructionExperience: '',
    yearsConstruction: '',
    yearsCleaning: '',
    cleaningSkills: [],
    tradeSkills: [],
    certifications: [],
    languagesSpoken: '',
    additionalSkills: '',
  });

  const [employmentHistory, setEmploymentHistory] = useState([
    createEmptyEmployer(),
    createEmptyEmployer(),
  ]);

  const [references, setReferences] = useState([
    { name: '', relationship: '', phone: '' },
    { name: '', relationship: '', phone: '' },
  ]);

  const [emergencyContact, setEmergencyContact] = useState({ name: '', phone: '' });
  const [referralSource, setReferralSource] = useState('');

  const today = new Date().toISOString().split('T')[0];
  const [signature, setSignature] = useState({
    lieDetectorSignatureName: '',
    lieDetectorSignatureDate: today,
    typedName: '',
    signedDate: today,
    consentAccepted: false,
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
          setApplicantInfo((prev) => ({
            ...prev,
            fullLegalName: app.applicantInfo.fullLegalName || prev.fullLegalName,
            preferredName: app.applicantInfo.preferredName || prev.preferredName,
            phone: app.applicantInfo.phone || prev.phone,
            altPhone: app.applicantInfo.altPhone || prev.altPhone,
            email: app.applicantInfo.email || prev.email,
            streetAddress: app.applicantInfo.streetAddress || prev.streetAddress,
            city: app.applicantInfo.city || prev.city,
            state: app.applicantInfo.state || prev.state,
            zipCode: app.applicantInfo.zipCode || prev.zipCode,
            preferredContactMethod: app.applicantInfo.preferredContactMethod || '',
            over18: toYesNo(app.applicantInfo.over18),
            legallyAuthorizedUS: toYesNo(app.applicantInfo.legallyAuthorizedUS),
            needsSponsorship: toYesNo(app.applicantInfo.needsSponsorship),
          }));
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

  const toggleItem = (arr, val) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleAvailabilityChange = (idx, field, value) => {
    setWeeklyAvailability((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleEmployerChange = (idx, field, value) => {
    setEmploymentHistory((prev) =>
      prev.map((emp, i) => (i === idx ? { ...emp, [field]: value } : emp))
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
    if (!applicantInfo.phone.trim() || !applicantInfo.email.trim()) {
      setSubmitError('Mobile phone and email address are required.');
      return;
    }
    if (
      !applicantInfo.streetAddress.trim() ||
      !applicantInfo.city.trim() ||
      !applicantInfo.state.trim() ||
      !applicantInfo.zipCode.trim()
    ) {
      setSubmitError('Please complete your full street address, city, state, and ZIP code.');
      return;
    }
    if (!applicantInfo.over18 || !applicantInfo.legallyAuthorizedUS || !applicantInfo.needsSponsorship) {
      setSubmitError('Please answer the age, work authorization, and sponsorship questions in Section 01.');
      return;
    }
    if (
      positionDetails.positionsOfInterest.length === 0 &&
      !positionDetails.otherPosition.trim()
    ) {
      setSubmitError('Please select at least one position or enter one under "Other position" in Section 02.');
      return;
    }
    if (!positionDetails.earliestStartDate) {
      setSubmitError('Please enter your earliest available start date in Section 02.');
      return;
    }
    if (
      !positionDetails.ableToTravel ||
      !positionDetails.willingToWorkOvertime ||
      !positionDetails.canPerformEssentialDuties
    ) {
      setSubmitError('Please answer the required travel, overtime, and essential duties questions in Section 02.');
      return;
    }
    if (!experienceAndSkills.hasConstructionExperience) {
      setSubmitError('Please indicate whether you have previous construction experience in Section 04.');
      return;
    }

    const drawnSignature =
      sigRef.current && !sigRef.current.isEmpty()
        ? sigRef.current.toDataURL('image/png')
        : '';

    if (!signature.lieDetectorSignatureName.trim() || !signature.lieDetectorSignatureDate) {
      setSubmitError('Please sign and date the Maryland lie detector notice in Section 07.');
      return;
    }
    if (!signature.typedName.trim() || !signature.signedDate) {
      setSubmitError('Please type your full name and date for the application declaration in Section 07.');
      return;
    }
    if (!signature.consentAccepted) {
      setSubmitError('Please check the electronic signature consent box before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/staff-applications/public/${token}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantInfo: {
            ...applicantInfo,
            over18: fromYesNo(applicantInfo.over18),
            legallyAuthorizedUS: fromYesNo(applicantInfo.legallyAuthorizedUS),
            needsSponsorship: fromYesNo(applicantInfo.needsSponsorship),
          },
          positionDetails: {
            ...positionDetails,
            legallyAuthorizedUS: fromYesNo(applicantInfo.legallyAuthorizedUS),
            ableToTravel: fromYesNo(positionDetails.ableToTravel),
            willingToWorkOvertime: fromYesNo(positionDetails.willingToWorkOvertime),
            reliableTransportation: fromYesNo(positionDetails.reliableTransportation),
            validDriversLicense: fromYesNo(positionDetails.validDriversLicense),
            canPerformEssentialDuties: fromYesNo(positionDetails.canPerformEssentialDuties),
          },
          weeklyAvailability,
          experienceAndSkills: {
            ...experienceAndSkills,
            hasConstructionExperience: fromYesNo(experienceAndSkills.hasConstructionExperience),
          },
          employmentHistory,
          references,
          emergencyContact,
          referralSource,
          signature: {
            lieDetectorSignatureName: signature.lieDetectorSignatureName.trim(),
            lieDetectorSignatureDate: signature.lieDetectorSignatureDate,
            typedName: signature.typedName.trim(),
            signatureDataUrl: drawnSignature,
            signedDate: signature.signedDate,
            consentAccepted: signature.consentAccepted,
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
      <Box sx={{ minHeight: '100vh', bgcolor: '#EEF2F6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress sx={{ color: TEAL }} />
      </Box>
    );
  }

  if (loadError) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#EEF2F6', py: 8 }}>
        <Container maxWidth="sm">
          <Paper sx={{ p: 4, textAlign: 'center', borderTop: `6px solid ${NAVY}` }}>
            <Typography variant="h5" fontWeight={700} color={NAVY} gutterBottom>
              Link Unavailable
            </Typography>
            <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>
            <Typography variant="body2" color="text.secondary">
              Please contact DSJ Construction &amp; Services LLC at +1 (240) 877-3053 to request a new link.
            </Typography>
          </Paper>
        </Container>
      </Box>
    );
  }

  if (submittedInfo) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: '#EEF2F6', py: 8 }}>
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
                sx={{ bgcolor: '#E6F4F4', color: TEAL, fontWeight: 700, mb: 2 }}
              />
            )}
            <Typography variant="caption" display="block" color="text.secondary">
              {DSJ_FOOTER_TEXT}
            </Typography>
          </Paper>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#EEF2F6', py: { xs: 2, md: 4 }, px: 1 }}>
      <Container maxWidth="md" disableGutters>
        <Paper elevation={3} sx={{ overflow: 'hidden', borderRadius: 2 }}>
          {/* DSJ Navy + Teal Header matching merged HTML */}
          <Box
            sx={{
              bgcolor: NAVY,
              color: '#fff',
              px: { xs: 2.5, sm: 4 },
              py: 2.5,
              borderBottom: `5px solid ${TEAL}`,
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
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  bgcolor: '#fff',
                  objectFit: 'contain',
                  p: 0.4,
                }}
              />
              <Box>
                <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: 0.3, lineHeight: 1.2 }}>
                  DSJ Construction &amp; Services LLC
                </Typography>
                <Typography variant="body2" sx={{ color: '#D9E2EC', mt: 0.3 }}>
                  Employment Application: Construction, Maintenance, Repairs, Painting and Cleaning
                </Typography>
              </Box>
            </Stack>
            <Chip
              label="CONFIDENTIAL"
              size="small"
              sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', fontWeight: 600, letterSpacing: 1 }}
            />
          </Box>

          <Box component="form" onSubmit={handleSubmit} sx={{ px: { xs: 2, sm: 4 }, py: 3 }}>
            <Alert severity="info" sx={{ mb: 1.5 }}>
              Fields marked <strong>*</strong> are required. <strong>Please do not include Social Security, ID or bank account numbers.</strong>
              {meta?.applicationNumber ? ` (Ref: ${meta.applicationNumber})` : ''}
            </Alert>

            {submitError && (
              <Alert severity="error" sx={{ my: 2 }} onClose={() => setSubmitError('')}>
                {submitError}
              </Alert>
            )}

            {/* 01. PERSONAL INFORMATION */}
            <SectionHeader number="01" title="Personal information" />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="Full legal name"
                  value={applicantInfo.fullLegalName}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, fullLegalName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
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
                  label="Mobile phone"
                  value={applicantInfo.phone}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Alternate phone (optional)"
                  value={applicantInfo.altPhone}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, altPhone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  required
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
                  required
                  size="small"
                  label="Street address"
                  value={applicantInfo.streetAddress}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, streetAddress: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="City"
                  value={applicantInfo.city}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, city: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="State"
                  value={applicantInfo.state}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, state: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="ZIP code"
                  value={applicantInfo.zipCode}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, zipCode: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="body2" fontWeight={600}>Preferred contact method</Typography>
                <RadioGroup
                  row
                  value={applicantInfo.preferredContactMethod}
                  onChange={(e) => setApplicantInfo({ ...applicantInfo, preferredContactMethod: e.target.value })}
                >
                  {CONTACT_METHOD_OPTIONS.map((opt) => (
                    <FormControlLabel
                      key={opt}
                      value={opt}
                      control={<Radio size="small" sx={{ '&.Mui-checked': { color: TEAL } }} />}
                      label={opt}
                    />
                  ))}
                </RadioGroup>
              </Grid>
              <Grid item xs={12} sm={4}>
                <YesNoGroup
                  required
                  label="Are you at least 18 years old?"
                  value={applicantInfo.over18}
                  onChange={(v) => setApplicantInfo({ ...applicantInfo, over18: v })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <YesNoGroup
                  required
                  label="Legally authorized to work in the US?"
                  value={applicantInfo.legallyAuthorizedUS}
                  onChange={(v) => setApplicantInfo({ ...applicantInfo, legallyAuthorizedUS: v })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <YesNoGroup
                  required
                  label="Need visa sponsorship now or later?"
                  value={applicantInfo.needsSponsorship}
                  onChange={(v) => setApplicantInfo({ ...applicantInfo, needsSponsorship: v })}
                />
              </Grid>
            </Grid>

            {/* 02. POSITION AND EMPLOYMENT DETAILS */}
            <SectionHeader number="02" title="Position and employment details" />
            <Typography variant="caption" fontWeight={700} color="text.secondary">
              Cleaning positions
            </Typography>
            <FormGroup row sx={{ mb: 1.5 }}>
              {CLEANING_POSITION_OPTIONS.map((pos) => (
                <FormControlLabel
                  key={pos}
                  control={
                    <Checkbox
                      size="small"
                      checked={positionDetails.positionsOfInterest.includes(pos)}
                      onChange={() =>
                        setPositionDetails((prev) => ({
                          ...prev,
                          positionsOfInterest: toggleItem(prev.positionsOfInterest, pos),
                        }))
                      }
                    />
                  }
                  label={pos}
                />
              ))}
            </FormGroup>

            <Typography variant="caption" fontWeight={700} color="text.secondary">
              Construction, repair and maintenance positions
            </Typography>
            <FormGroup row sx={{ mb: 1.5 }}>
              {CONSTRUCTION_POSITION_OPTIONS.map((pos) => (
                <FormControlLabel
                  key={pos}
                  control={
                    <Checkbox
                      size="small"
                      checked={positionDetails.positionsOfInterest.includes(pos)}
                      onChange={() =>
                        setPositionDetails((prev) => ({
                          ...prev,
                          positionsOfInterest: toggleItem(prev.positionsOfInterest, pos),
                        }))
                      }
                    />
                  }
                  label={pos}
                />
              ))}
            </FormGroup>

            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  label="Other position"
                  value={positionDetails.otherPosition}
                  onChange={(e) => setPositionDetails({ ...positionDetails, otherPosition: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Employment type
                </Typography>
                <FormGroup row>
                  {EMPLOYMENT_TYPE_OPTIONS.map((t) => (
                    <FormControlLabel
                      key={t}
                      control={
                        <Checkbox
                          size="small"
                          checked={positionDetails.employmentTypes.includes(t)}
                          onChange={() =>
                            setPositionDetails((prev) => ({
                              ...prev,
                              employmentTypes: toggleItem(prev.employmentTypes, t),
                            }))
                          }
                        />
                      }
                      label={t}
                    />
                  ))}
                </FormGroup>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Preferred pay schedule
                </Typography>
                <RadioGroup
                  row
                  value={positionDetails.paySchedule}
                  onChange={(e) => setPositionDetails({ ...positionDetails, paySchedule: e.target.value })}
                >
                  {PAY_SCHEDULE_OPTIONS.map((p) => (
                    <FormControlLabel key={p} value={p} control={<Radio size="small" />} label={p} />
                  ))}
                </RadioGroup>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Desired pay rate (optional)"
                  placeholder="e.g., $20/hr"
                  value={positionDetails.desiredPayRate}
                  onChange={(e) => setPositionDetails({ ...positionDetails, desiredPayRate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  type="date"
                  label="Earliest available start date"
                  InputLabelProps={{ shrink: true }}
                  value={positionDetails.earliestStartDate}
                  onChange={(e) => setPositionDetails({ ...positionDetails, earliestStartDate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <YesNoGroup
                  required
                  label="Are you able to travel to different job sites?"
                  value={positionDetails.ableToTravel}
                  onChange={(v) => setPositionDetails({ ...positionDetails, ableToTravel: v })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <YesNoGroup
                  required
                  label="Are you willing to work overtime?"
                  value={positionDetails.willingToWorkOvertime}
                  onChange={(v) => setPositionDetails({ ...positionDetails, willingToWorkOvertime: v })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <YesNoGroup
                  label="Do you have reliable transportation to job sites?"
                  value={positionDetails.reliableTransportation}
                  onChange={(v) => setPositionDetails({ ...positionDetails, reliableTransportation: v })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <YesNoGroup
                  label="Valid driver's license? (only for driving positions)"
                  value={positionDetails.validDriversLicense}
                  onChange={(v) => setPositionDetails({ ...positionDetails, validDriversLicense: v })}
                />
              </Grid>
              <Grid item xs={12}>
                <YesNoGroup
                  required
                  label="Can you perform the essential duties of the position, with or without reasonable accommodation?"
                  value={positionDetails.canPerformEssentialDuties}
                  onChange={(v) => setPositionDetails({ ...positionDetails, canPerformEssentialDuties: v })}
                />
              </Grid>
            </Grid>

            {/* 03. WEEKLY AVAILABILITY */}
            <SectionHeader
              number="03"
              title="Weekly availability"
              subtitle="Select the days you can work and enter your preferred hours."
            />
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#E6F0F2' }}>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>Day</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700, color: NAVY }}>Available</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>Preferred start</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: NAVY }}>Preferred end</TableCell>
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

            {/* 04. EXPERIENCE AND SKILLS */}
            <SectionHeader number="04" title="Experience and skills" />
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <YesNoGroup
                  required
                  label="Do you have previous construction experience?"
                  value={experienceAndSkills.hasConstructionExperience}
                  onChange={(v) =>
                    setExperienceAndSkills({ ...experienceAndSkills, hasConstructionExperience: v })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  inputProps={{ min: 0, max: 60 }}
                  label="Years of construction / maintenance experience"
                  value={experienceAndSkills.yearsConstruction}
                  onChange={(e) =>
                    setExperienceAndSkills({ ...experienceAndSkills, yearsConstruction: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  inputProps={{ min: 0, max: 60 }}
                  label="Years of professional cleaning experience"
                  value={experienceAndSkills.yearsCleaning}
                  onChange={(e) =>
                    setExperienceAndSkills({ ...experienceAndSkills, yearsCleaning: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Cleaning work you have performed
                </Typography>
                <Grid container sx={{ mt: 0.25 }}>
                  {CLEANING_SKILL_OPTIONS.map((skill) => (
                    <Grid item xs={12} sm={4} key={skill}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={experienceAndSkills.cleaningSkills.includes(skill)}
                            onChange={() =>
                              setExperienceAndSkills((prev) => ({
                                ...prev,
                                cleaningSkills: toggleItem(prev.cleaningSkills, skill),
                              }))
                            }
                          />
                        }
                        label={<Typography variant="body2">{skill}</Typography>}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Construction and maintenance skills
                </Typography>
                <Grid container sx={{ mt: 0.25 }}>
                  {TRADE_SKILL_OPTIONS.map((skill) => (
                    <Grid item xs={12} sm={4} key={skill}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={experienceAndSkills.tradeSkills.includes(skill)}
                            onChange={() =>
                              setExperienceAndSkills((prev) => ({
                                ...prev,
                                tradeSkills: toggleItem(prev.tradeSkills, skill),
                              }))
                            }
                          />
                        }
                        label={<Typography variant="body2">{skill}</Typography>}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Safety training and certifications
                </Typography>
                <Grid container sx={{ mt: 0.25 }}>
                  {CERTIFICATION_OPTIONS.map((cert) => (
                    <Grid item xs={12} sm={4} key={cert}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={experienceAndSkills.certifications.includes(cert)}
                            onChange={() =>
                              setExperienceAndSkills((prev) => ({
                                ...prev,
                                certifications: toggleItem(prev.certifications, cert),
                              }))
                            }
                          />
                        }
                        label={<Typography variant="body2">{cert}</Typography>}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Grid>
              <Grid item xs={12}>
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
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  label="Other skills or licenses"
                  value={experienceAndSkills.additionalSkills}
                  onChange={(e) =>
                    setExperienceAndSkills({ ...experienceAndSkills, additionalSkills: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12}>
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
              </Grid>
            </Grid>

            {/* 05. EMPLOYMENT HISTORY (2 employers) */}
            <SectionHeader number="05" title="Employment history" />
            {['Most recent employer', 'Previous employer'].map((heading, idx) => (
              <Box key={heading} sx={{ mb: idx === 0 ? 3 : 0 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ color: TEAL, mb: 1.25 }}>
                  {heading}
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Company / project name"
                      value={employmentHistory[idx].company}
                      onChange={(e) => handleEmployerChange(idx, 'company', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Job title"
                      value={employmentHistory[idx].jobTitle}
                      onChange={(e) => handleEmployerChange(idx, 'jobTitle', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      type="month"
                      label="From"
                      InputLabelProps={{ shrink: true }}
                      value={employmentHistory[idx].fromMonth}
                      onChange={(e) => handleEmployerChange(idx, 'fromMonth', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      type="month"
                      label="To"
                      InputLabelProps={{ shrink: true }}
                      value={employmentHistory[idx].toMonth}
                      onChange={(e) => handleEmployerChange(idx, 'toMonth', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Employer phone (optional)"
                      value={employmentHistory[idx].employerPhone}
                      onChange={(e) => handleEmployerChange(idx, 'employerPhone', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Reason for leaving (optional)"
                      value={employmentHistory[idx].reasonForLeaving}
                      onChange={(e) => handleEmployerChange(idx, 'reasonForLeaving', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      size="small"
                      multiline
                      rows={2}
                      label="Main duties"
                      value={employmentHistory[idx].mainDuties}
                      onChange={(e) => handleEmployerChange(idx, 'mainDuties', e.target.value)}
                    />
                  </Grid>
                </Grid>
              </Box>
            ))}

            {/* 06. REFERENCES AND EMERGENCY CONTACT */}
            <SectionHeader number="06" title="References and emergency contact" />
            <Grid container spacing={2}>
              {references.map((ref, idx) => (
                <React.Fragment key={idx}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label={`Reference ${idx + 1}: name`}
                      value={ref.name}
                      onChange={(e) => handleReferenceChange(idx, 'name', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Relationship"
                      value={ref.relationship}
                      onChange={(e) => handleReferenceChange(idx, 'relationship', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Phone"
                      value={ref.phone}
                      onChange={(e) => handleReferenceChange(idx, 'phone', e.target.value)}
                    />
                  </Grid>
                </React.Fragment>
              ))}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Emergency contact name (optional)"
                  value={emergencyContact.name}
                  onChange={(e) => setEmergencyContact({ ...emergencyContact, name: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Emergency contact phone (optional)"
                  value={emergencyContact.phone}
                  onChange={(e) => setEmergencyContact({ ...emergencyContact, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  label="How did you hear about us?"
                  value={referralSource}
                  onChange={(e) => setReferralSource(e.target.value)}
                />
              </Grid>
            </Grid>

            {/* 07. DECLARATION AND SIGNATURE */}
            <SectionHeader number="07" title="Declaration and signature" />
            <Typography variant="body2" sx={{ mb: 2 }}>
              I certify that the information provided is true and complete to the best of my knowledge. I understand that false or omitted information may disqualify me or end my employment. I authorize DSJ Construction &amp; Services LLC to contact the employers and references listed. I understand that submitting this application does not guarantee employment and does not create an employment contract.
            </Typography>

            <Paper
              variant="outlined"
              sx={{
                p: 2,
                mb: 2.5,
                borderLeft: `4px solid ${TEAL}`,
                bgcolor: '#F8FAFC',
              }}
            >
              <Typography variant="body2" fontWeight={700} sx={{ color: NAVY }}>
                {MARYLAND_LIE_DETECTOR_NOTICE}
              </Typography>
            </Paper>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={8}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="Signature for the lie detector notice (type your full name)"
                  value={signature.lieDetectorSignatureName}
                  onChange={(e) => setSignature({ ...signature, lieDetectorSignatureName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  type="date"
                  label="Date"
                  InputLabelProps={{ shrink: true }}
                  value={signature.lieDetectorSignatureDate}
                  onChange={(e) => setSignature({ ...signature, lieDetectorSignatureDate: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={8}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  label="Applicant signature for this application (type your full name)"
                  value={signature.typedName}
                  onChange={(e) => setSignature({ ...signature, typedName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  required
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
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={signature.consentAccepted}
                      onChange={(e) => setSignature({ ...signature, consentAccepted: e.target.checked })}
                      required
                    />
                  }
                  label={
                    <Typography variant="body2">
                      I agree that my typed name is my electronic signature and that DSJ may use this information to evaluate my application. <strong>*</strong>
                    </Typography>
                  }
                />
              </Grid>
            </Grid>

            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, mb: 3 }}>
              DSJ is an equal opportunity employer. Employment decisions are based on job-related qualifications. If you need an accommodation to complete this application, call +1 (240) 877-3053.
            </Typography>

            <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap>
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting || uploadingResume}
                sx={{ bgcolor: TEAL, '&:hover': { bgcolor: '#0A6463' }, px: 5, fontWeight: 700 }}
              >
                {submitting ? 'Submitting...' : 'Submit application'}
              </Button>
              <Button
                type="button"
                variant="outlined"
                size="large"
                startIcon={<PrintIcon />}
                onClick={() => window.print()}
                sx={{ borderColor: TEAL, color: TEAL }}
              >
                Print / Save as PDF
              </Button>
            </Stack>
          </Box>

          <Box sx={{ bgcolor: '#F0F4F8', py: 2, px: 3, textAlign: 'center', borderTop: '1px solid #d9e2ec' }}>
            <Typography variant="caption" color="text.secondary">
              {DSJ_FOOTER_TEXT}
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
};

export default PublicStaffApplication;
