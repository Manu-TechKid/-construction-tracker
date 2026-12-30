import { useState } from 'react';
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  ArrowForward as ArrowForwardIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import { useLoginMutation } from '../../features/auth/authApiSlice';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [login, { isLoading }] = useLoginMutation();
  const [formErrors, setFormErrors] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .email('Enter a valid email')
      .required('Email is required'),
    password: Yup.string()
      .min(6, 'Password must be at least 6 characters')
      .required('Password is required'),
  });

  const formik = useFormik({
    initialValues: {
      email: '',
      password: '',
    },
    validationSchema,
    onSubmit: async (values) => {
      try {
        setFormErrors(null);
        await login(values).unwrap();
        navigate(from, { replace: true });
      } catch (err) {
        let errorMessage = 'Login failed. Please try again.';
        if (err?.status === 401) {
          errorMessage = 'Invalid email or password.';
        } else if (err?.status === 429) {
          errorMessage = 'Too many login attempts. Please wait and try again.';
        } else if (err?.status >= 500) {
          errorMessage = 'Server error. Please try again later.';
        } else if (err?.data?.message) {
          errorMessage = err.data.message;
        }
        setFormErrors(errorMessage);
      }
    },
  });

  return (
    <Box sx={{ width: '100%' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 0.75, fontWeight: 700, color: 'text.primary' }}>
        Welcome back
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3.5 }}>
        Sign in to your account to continue
      </Typography>

      {formErrors && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {formErrors}
        </Alert>
      )}

      <form onSubmit={formik.handleSubmit}>
        <Stack spacing={2.25}>
          <Box>
            <Typography variant="body2" fontWeight={600} sx={{ mb: 0.75, color: 'text.primary' }}>
              Email <Box component="span" sx={{ color: 'error.main' }}>*</Box>
            </Typography>
            <TextField
              fullWidth
              id="email"
              name="email"
              placeholder="Enter your email"
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.email && Boolean(formik.errors.email)}
              helperText={formik.touched.email && formik.errors.email}
              autoComplete="email"
              size="medium"
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'background.paper',
                },
                '& .MuiInputBase-input': {
                  fontSize: { xs: '16px', sm: '0.95rem' },
                  py: 1.4,
                },
              }}
            />
          </Box>

          <Box>
            <Typography variant="body2" fontWeight={600} sx={{ mb: 0.75, color: 'text.primary' }}>
              Password <Box component="span" sx={{ color: 'error.main' }}>*</Box>
            </Typography>
            <TextField
              fullWidth
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.password && Boolean(formik.errors.password)}
              helperText={formik.touched.password && formik.errors.password}
              autoComplete="current-password"
              size="medium"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle password visibility"
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      size="small"
                    >
                      {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'background.paper',
                },
                '& .MuiInputBase-input': {
                  fontSize: { xs: '16px', sm: '0.95rem' },
                  py: 1.4,
                },
              }}
            />
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -0.75 }}>
            <Link
              component={RouterLink}
              to="/forgot-password"
              variant="body2"
              sx={{ fontWeight: 500, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Forgot password?
            </Link>
          </Box>

          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={isLoading || formik.isSubmitting}
            endIcon={!(isLoading || formik.isSubmitting) ? <ArrowForwardIcon /> : null}
            sx={{
              py: 1.4,
              fontSize: '0.95rem',
              fontWeight: 600,
              borderRadius: 2,
            }}
          >
            {(isLoading || formik.isSubmitting) ? (
              <>
                <CircularProgress size={20} color="inherit" sx={{ mr: 1 }} />
                Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </Button>

          <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ pt: 1 }}>
            Don&apos;t have an account?{' '}
            <Link
              component={RouterLink}
              to="/register"
              sx={{ fontWeight: 600, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Create one
            </Link>
          </Typography>
        </Stack>
      </form>
    </Box>
  );
};

export default Login;
