import { useMemo } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { keyframes } from '@mui/system';

const snowfall = keyframes`
  0% {
    transform: translateY(-12px) translateX(0px);
    opacity: 0;
  }
  10% {
    opacity: 0.9;
  }
  50% {
    transform: translateY(50vh) translateX(18px);
  }
  90% {
    opacity: 0.7;
  }
  100% {
    transform: translateY(104vh) translateX(-10px);
    opacity: 0;
  }
`;

const twinkle = keyframes`
  0%, 100% {
    opacity: 0.72;
    transform: scale(0.95);
    filter: brightness(0.95);
  }
  50% {
    opacity: 1;
    transform: scale(1.12);
    filter: brightness(1.3);
  }
`;

const isFestiveSeason = () => {
  const now = new Date();
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();
  return month === 11 || (month === 0 && day <= 7);
};

const LIGHT_COLORS = [
  { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.75)' },  // Festive red
  { color: '#facc15', glow: 'rgba(250, 204, 21, 0.75)' }, // Warm gold
  { color: '#22c55e', glow: 'rgba(34, 197, 94, 0.75)' },  // Evergreen
  { color: '#3b82f6', glow: 'rgba(59, 130, 246, 0.75)' }, // Winter blue
];

// Deterministic snowflake layout so renders never jump
const SNOWFLAKES = Array.from({ length: 38 }, (_, i) => ({
  id: i,
  left: ((i * 29 + 7) % 98) + 1,
  size: (i % 4 === 0 ? 5 : i % 3 === 0 ? 3.5 : 2.5),
  duration: 7 + (i % 7) * 1.4,
  delay: -((i * 1.3) % 10),
  opacity: 0.35 + ((i % 5) * 0.13),
}));

const AuthLayout = ({ children }) => {
  const logoUrl = process.env.REACT_APP_DSJ_LOGO_URL;
  const festive = useMemo(() => isFestiveSeason(), []);
  const bulbCount = 14;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        backgroundColor: 'background.default',
      }}
    >
      {/* Left Branded Panel — Festive dark emerald/slate split-screen */}
      <Box
        sx={{
          flex: { xs: 'none', md: '1 1 50%' },
          minHeight: { xs: 200, md: '100vh' },
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          px: { xs: 3, md: 6 },
          py: { xs: 5, md: 6 },
          color: '#ffffff',
          background: festive
            ? 'radial-gradient(circle at 18% 20%, rgba(185, 28, 28, 0.24), transparent 44%), radial-gradient(circle at 82% 82%, rgba(202, 138, 4, 0.14), transparent 42%), radial-gradient(circle at 50% 48%, rgba(16, 185, 129, 0.14), transparent 55%), linear-gradient(155deg, #071b14 0%, #0d2b20 48%, #0c1715 100%)'
            : 'radial-gradient(circle at 20% 25%, rgba(16, 185, 129, 0.14), transparent 45%), radial-gradient(circle at 80% 75%, rgba(37, 99, 235, 0.16), transparent 45%), linear-gradient(155deg, #061713 0%, #0b241e 48%, #0f172a 100%)',
        }}
      >
        {/* Subtle Architectural Grid Overlay */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '54px 54px',
            pointerEvents: 'none',
          }}
        />

        {/* Twinkling Holiday String Lights along top edge */}
        {festive && (
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 52,
              pointerEvents: 'none',
              zIndex: 2,
              overflow: 'hidden',
            }}
          >
            {/* Curved string wire SVG */}
            <svg
              viewBox="0 0 1400 44"
              preserveAspectRatio="none"
              style={{ width: '100%', height: 40, display: 'block' }}
            >
              {Array.from({ length: bulbCount }, (_, i) => {
                const seg = 1400 / bulbCount;
                const x1 = i * seg;
                const x2 = (i + 1) * seg;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={i}
                    d={`M ${x1} 2 Q ${cx} 26 ${x2} 2`}
                    stroke="rgba(226, 232, 240, 0.32)"
                    strokeWidth="1.4"
                    fill="none"
                  />
                );
              })}
            </svg>

            {/* Glowing Bulbs */}
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 44,
              }}
            >
              {Array.from({ length: bulbCount }, (_, i) => {
                const light = LIGHT_COLORS[i % LIGHT_COLORS.length];
                const leftPct = ((i + 0.5) / bulbCount) * 100;
                return (
                  <Box
                    key={i}
                    sx={{
                      position: 'absolute',
                      left: `${leftPct}%`,
                      top: 13,
                      transform: 'translateX(-50%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                    }}
                  >
                    <Box
                      sx={{
                        width: 4,
                        height: 4,
                        bgcolor: 'rgba(203, 213, 225, 0.55)',
                        borderRadius: '2px 2px 0 0',
                      }}
                    />
                    <Box
                      sx={{
                        width: 9,
                        height: 13,
                        borderRadius: '50% 50% 45% 45%',
                        backgroundColor: light.color,
                        boxShadow: `0 0 10px 2px ${light.glow}, 0 0 22px 6px ${light.glow}`,
                        animation: `${twinkle} ${2.2 + (i % 4) * 0.55}s ease-in-out ${(i % 5) * 0.35}s infinite`,
                      }}
                    />
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}

        {/* Gentle Falling Snowflakes */}
        {festive && (
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              overflow: 'hidden',
              zIndex: 1,
            }}
          >
            {SNOWFLAKES.map((flake) => (
              <Box
                key={flake.id}
                sx={{
                  position: 'absolute',
                  top: -12,
                  left: `${flake.left}%`,
                  width: flake.size,
                  height: flake.size,
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  opacity: flake.opacity,
                  boxShadow: flake.size >= 4 ? '0 0 6px rgba(255,255,255,0.65)' : 'none',
                  animation: `${snowfall} ${flake.duration}s linear ${flake.delay}s infinite`,
                }}
              />
            ))}
          </Box>
        )}

        {/* Brand Content */}
        <Box sx={{ position: 'relative', zIndex: 3, maxWidth: 420, width: '100%' }}>
          <Stack direction="row" spacing={1.5} alignItems="center" mb={{ xs: 1.5, md: 3 }}>
            {logoUrl ? (
              <Box
                component="img"
                src={logoUrl}
                alt="DSJ Logo"
                sx={{
                  width: { xs: 44, md: 54 },
                  height: { xs: 44, md: 54 },
                  borderRadius: 2,
                  objectFit: 'cover',
                  bgcolor: '#ffffff',
                  p: 0.4,
                  boxShadow: '0 8px 28px rgba(0,0,0,0.4)',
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
              color: 'rgba(226, 232, 240, 0.85)',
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
                <Typography variant="body2" sx={{ color: 'rgba(226, 232, 240, 0.88)' }}>
                  {item}
                </Typography>
              </Stack>
            ))}
          </Stack>

          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'rgba(203, 213, 225, 0.85)' }}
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
          backgroundColor: (theme) => (theme.palette.mode === 'light' ? '#f4f7fa' : '#0b1120'),
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 420 }}>
          {/* Festive Holiday Greeting Banner (auto-active Dec 1 – Jan 7) */}
          {festive && (
            <Box
              sx={{
                mb: 3,
                p: '3px',
                borderRadius: 2.5,
                background:
                  'repeating-linear-gradient(135deg, #b91c1c 0px, #b91c1c 10px, #f8fafc 10px, #f8fafc 20px, #15803d 20px, #15803d 30px, #f8fafc 30px, #f8fafc 40px)',
                boxShadow: '0 8px 20px rgba(153, 27, 27, 0.22)',
              }}
            >
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="center"
                sx={{
                  px: 2,
                  py: 1.25,
                  borderRadius: 2,
                  bgcolor: '#7f1d1d',
                  color: '#fef2f2',
                }}
              >
                <Typography component="span" sx={{ fontSize: 22, lineHeight: 1 }}>
                  🎄
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.35, color: '#ffffff' }}>
                  Merry Christmas and a Happy New Year from the DSJ team!
                </Typography>
              </Stack>
            </Box>
          )}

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
