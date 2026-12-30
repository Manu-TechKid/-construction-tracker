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
    opacity: 0.92;
  }
  50% {
    transform: translateY(50vh) translateX(20px);
  }
  90% {
    opacity: 0.72;
  }
  100% {
    transform: translateY(104vh) translateX(-12px);
    opacity: 0;
  }
`;

const twinkle = keyframes`
  0%, 100% {
    opacity: 0.65;
    transform: scale(0.92);
    filter: brightness(0.95);
  }
  50% {
    opacity: 1;
    transform: scale(1.16);
    filter: brightness(1.35);
  }
`;

const shimmerBorder = keyframes`
  0% {
    background-position: 0% 50%;
  }
  100% {
    background-position: 200% 50%;
  }
`;

const isFestiveSeason = () => {
  const now = new Date();
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();
  return month === 11 || (month === 0 && day <= 7);
};

// Distinct Winter Midnight / Champagne-Gold & Ice-Blue festive bulb palette
const LIGHT_COLORS = [
  { color: '#fde68a', glow: 'rgba(253, 230, 138, 0.8)' },  // Champagne gold
  { color: '#67e8f9', glow: 'rgba(103, 232, 249, 0.8)' },  // Ice cyan
  { color: '#f9a8d4', glow: 'rgba(249, 168, 212, 0.75)' }, // Winter rose
  { color: '#f8fafc', glow: 'rgba(248, 250, 252, 0.85)' }, // Pearl white
  { color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.78)' }, // Aurora violet
];

// Deterministic snowflake & sparkle layout so renders stay silky smooth
const SNOWFLAKES = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  left: ((i * 23 + 11) % 98) + 1,
  size: i % 5 === 0 ? 5.5 : i % 3 === 0 ? 3.5 : 2.5,
  duration: 7.5 + (i % 7) * 1.35,
  delay: -((i * 1.4) % 11),
  opacity: 0.35 + ((i % 5) * 0.14),
  tint: i % 4 === 0 ? '#bae6fd' : i % 7 === 0 ? '#fef08a' : '#ffffff',
}));

const AuthLayout = ({ children }) => {
  const logoUrl = process.env.REACT_APP_DSJ_LOGO_URL;
  const festive = useMemo(() => isFestiveSeason(), []);
  const bulbCount = 15;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        backgroundColor: 'background.default',
      }}
    >
      {/* Left Branded Panel — Distinct Winter Midnight Navy & Aurora festive theme */}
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
            ? 'radial-gradient(circle at 18% 22%, rgba(99, 102, 241, 0.28), transparent 44%), radial-gradient(circle at 82% 18%, rgba(56, 189, 248, 0.2), transparent 40%), radial-gradient(circle at 72% 84%, rgba(250, 204, 21, 0.16), transparent 42%), linear-gradient(150deg, #090d24 0%, #11193b 48%, #1e1638 100%)'
            : 'radial-gradient(circle at 20% 25%, rgba(56, 189, 248, 0.16), transparent 45%), radial-gradient(circle at 80% 75%, rgba(99, 102, 241, 0.18), transparent 45%), linear-gradient(155deg, #090f20 0%, #0f172a 55%, #1e293b 100%)',
        }}
      >
        {/* Subtle Architectural Grid Overlay */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(rgba(226, 232, 240, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(226, 232, 240, 0.04) 1px, transparent 1px)',
            backgroundSize: '54px 54px',
            pointerEvents: 'none',
          }}
        />

        {/* Sparkling Winter-Gold & Ice-Blue String Lights */}
        {festive && (
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 54,
              pointerEvents: 'none',
              zIndex: 2,
              overflow: 'hidden',
            }}
          >
            <svg
              viewBox="0 0 1500 44"
              preserveAspectRatio="none"
              style={{ width: '100%', height: 42, display: 'block' }}
            >
              {Array.from({ length: bulbCount }, (_, i) => {
                const seg = 1500 / bulbCount;
                const x1 = i * seg;
                const x2 = (i + 1) * seg;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={i}
                    d={`M ${x1} 2 Q ${cx} 28 ${x2} 2`}
                    stroke="rgba(226, 232, 240, 0.36)"
                    strokeWidth="1.3"
                    fill="none"
                  />
                );
              })}
            </svg>

            <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: 46 }}>
              {Array.from({ length: bulbCount }, (_, i) => {
                const light = LIGHT_COLORS[i % LIGHT_COLORS.length];
                const leftPct = ((i + 0.5) / bulbCount) * 100;
                return (
                  <Box
                    key={i}
                    sx={{
                      position: 'absolute',
                      left: `${leftPct}%`,
                      top: 14,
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
                        bgcolor: 'rgba(226, 232, 240, 0.6)',
                        borderRadius: '2px 2px 0 0',
                      }}
                    />
                    <Box
                      sx={{
                        width: 8,
                        height: 12,
                        borderRadius: '50% 50% 45% 45%',
                        backgroundColor: light.color,
                        boxShadow: `0 0 10px 2px ${light.glow}, 0 0 24px 6px ${light.glow}`,
                        animation: `${twinkle} ${1.9 + (i % 4) * 0.5}s ease-in-out ${(i % 6) * 0.32}s infinite`,
                      }}
                    />
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}

        {/* Drifting Snow & Winter Sparkles */}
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
                  backgroundColor: flake.tint,
                  opacity: flake.opacity,
                  boxShadow: flake.size >= 3.5 ? `0 0 7px ${flake.tint}` : 'none',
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
                  boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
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
                sx={{ color: 'rgba(186, 230, 253, 0.9)', letterSpacing: '0.06em', textTransform: 'uppercase' }}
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
                <CheckCircleOutlineIcon sx={{ fontSize: 18, color: '#67e8f9' }} />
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
            sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'rgba(186, 230, 253, 0.82)' }}
          >
            <VerifiedUserOutlinedIcon sx={{ fontSize: 16, color: '#fde68a' }} />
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
          {/* Distinct Royal-Indigo & Champagne-Gold Shimmer Festive Banner */}
          {festive && (
            <Box
              sx={{
                mb: 3,
                p: '2px',
                borderRadius: 2.5,
                background: 'linear-gradient(90deg, #6366f1, #38bdf8, #fde68a, #a78bfa, #6366f1)',
                backgroundSize: '200% 200%',
                animation: `${shimmerBorder} 6s linear infinite`,
                boxShadow: '0 8px 24px rgba(30, 27, 75, 0.22)',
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
                  background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
                  color: '#f8fafc',
                }}
              >
                <Typography component="span" sx={{ fontSize: 22, lineHeight: 1 }}>
                  ✨
                </Typography>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25, color: '#fef9c3' }}>
                    Season&apos;s Greetings &amp; Happy New Year!
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(186, 230, 253, 0.9)' }}>
                    Warm wishes from the DSJ Construction &amp; Services team
                  </Typography>
                </Box>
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
