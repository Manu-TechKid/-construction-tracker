import { Box, Stack, Typography } from '@mui/material';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

const AuthLayout = ({ children }) => {
  const logoUrl = process.env.REACT_APP_DSJ_LOGO_URL;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        backgroundColor: 'background.default',
      }}
    >
      {/* Left Branded Panel — inspired by sleek dark architectural split-screen */}
      <Box
        sx={{
          flex: { xs: 'none', md: '1 1 50%' },
          minHeight: { xs: 180, md: '100vh' },
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          px: { xs: 3, md: 6 },
          py: { xs: 4, md: 6 },
          color: '#ffffff',
          background:
            'radial-gradient(circle at 20% 25%, rgba(16, 185, 129, 0.14), transparent 45%), radial-gradient(circle at 80% 75%, rgba(37, 99, 235, 0.16), transparent 45%), linear-gradient(155deg, #061713 0%, #0b241e 48%, #0f172a 100%)',
        }}
      >
        {/* Subtle Architectural Grid Overlay */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            pointerEvents: 'none',
          }}
        />

        <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 420, width: '100%' }}>
          <Stack direction="row" spacing={1.5} alignItems="center" mb={{ xs: 1.5, md: 3 }}>
            {logoUrl ? (
              <Box
                component="img"
                src={logoUrl}
                alt="DSJ Logo"
                sx={{
                  width: { xs: 42, md: 52 },
                  height: { xs: 42, md: 52 },
                  borderRadius: 2,
                  objectFit: 'cover',
                  bgcolor: '#ffffff',
                  p: 0.4,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                }}
              />
            ) : null}
            <Box>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: '#f8fafc',
                  fontSize: { xs: '1.35rem', md: '1.85rem' },
                  lineHeight: 1.1,
                }}
              >
                Construction Tracker
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: 'rgba(203, 213, 225, 0.85)', letterSpacing: '0.06em', textTransform: 'uppercase' }}
              >
                DSJ Construction & Services LLC
              </Typography>
            </Box>
          </Stack>

          <Typography
            variant="body1"
            sx={{
              color: 'rgba(226, 232, 240, 0.82)',
              mb: { xs: 0, md: 4 },
              fontSize: { xs: '0.9rem', md: '1rem' },
              lineHeight: 1.6,
            }}
          >
            Manage properties, work orders, DSJ cleaning checklists, follow-up calls, and workforce schedules in one unified portal.
          </Typography>

          <Stack spacing={1.5} sx={{ display: { xs: 'none', md: 'flex' }, mb: 5 }}>
            {[
              'Real-time cleaning checklists & red-alert tracking',
              'Automated client call follow-up reminders',
              'Work orders, invoicing, payroll & apartment history',
            ].map((item) => (
              <Stack key={item} direction="row" spacing={1.25} alignItems="center">
                <CheckCircleOutlineIcon sx={{ fontSize: 18, color: '#34d399' }} />
                <Typography variant="body2" sx={{ color: 'rgba(226, 232, 240, 0.85)' }}>
                  {item}
                </Typography>
              </Stack>
            ))}
          </Stack>

          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'rgba(148, 163, 184, 0.9)' }}
          >
            <VerifiedUserOutlinedIcon sx={{ fontSize: 16, color: '#60a5fa' }} />
            <Typography variant="caption">256-bit encrypted portal</Typography>
          </Stack>
        </Box>
      </Box>

      {/* Right Form Panel */}
      <Box
        sx={{
          flex: { xs: '1 1 auto', md: '1 1 50%' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          px: { xs: 2.5, sm: 4, md: 6 },
          py: { xs: 4, md: 6 },
          backgroundColor: (theme) => (theme.palette.mode === 'light' ? '#f8fafc' : '#0b1120'),
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 420 }}>
          {children}

          <Typography
            variant="caption"
            color="text.disabled"
            align="center"
            display="block"
            sx={{ mt: 4 }}
          >
            © {new Date().getFullYear()} DSJ Construction & Services LLC · Secure Access
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default AuthLayout;
