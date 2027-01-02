import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Switch,
  FormControlLabel,
  Chip,
  Divider,
  Paper,
  Grid,
  TextField,
  InputAdornment,
  Checkbox,
  Alert,
  CircularProgress,
  Stack,
} from '@mui/material';
import {
  Security as SecurityIcon,
  Search as SearchIcon,
  RestartAlt as ResetIcon,
  CheckBox as CheckAllIcon,
  ClearAll as ClearAllIcon,
  AttachMoney as CostIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  ASSIGNABLE_MODULES,
  ASSIGNABLE_MODULE_KEYS,
  MODULE_GROUPS,
  DEFAULT_VIEW_COSTS_BY_ROLE,
  getDefaultModulesForRole,
} from '../../constants/modulesConfig';
import { useUpdateUserPermissionsMutation } from '../../features/users/usersApiSlice';

const UserPermissionsDialog = ({ open, onClose, user, onSaved }) => {
  const [useCustomPermissions, setUseCustomPermissions] = useState(false);
  const [allowedModules, setAllowedModules] = useState([]);
  const [canViewCosts, setCanViewCosts] = useState(false);
  const [moduleActions, setModuleActions] = useState({});
  const [showWriteControls, setShowWriteControls] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [updateUserPermissions, { isLoading }] = useUpdateUserPermissionsMutation();

  useEffect(() => {
    if (!open || !user) return;
    const isCustom = Boolean(user.useCustomPermissions);
    setUseCustomPermissions(isCustom);
    setAllowedModules(
      isCustom
        ? (Array.isArray(user.allowedModules) ? user.allowedModules : [])
        : getDefaultModulesForRole(user.role)
    );
    setCanViewCosts(
      isCustom && typeof user.canViewCosts === 'boolean'
        ? user.canViewCosts
        : Boolean(DEFAULT_VIEW_COSTS_BY_ROLE[user.role])
    );
    setModuleActions(
      isCustom && user.moduleActions && typeof user.moduleActions === 'object'
        ? user.moduleActions
        : {}
    );
    setSearchTerm('');
    setShowWriteControls(false);
  }, [open, user]);

  const filteredByGroup = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return MODULE_GROUPS.map((groupName) => {
      const items = ASSIGNABLE_MODULES.filter((mod) => {
        if (mod.group !== groupName) return false;
        if (!q) return true;
        return (
          mod.label.toLowerCase().includes(q) ||
          mod.description.toLowerCase().includes(q) ||
          mod.group.toLowerCase().includes(q)
        );
      });
      return { groupName, items };
    }).filter((g) => g.items.length > 0);
  }, [searchTerm]);

  const toggleModule = (key) => {
    setAllowedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleGroup = (items) => {
    const keys = items.map((m) => m.key);
    const allSelected = keys.every((k) => allowedModules.includes(k));
    if (allSelected) {
      setAllowedModules((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setAllowedModules((prev) => [...new Set([...prev, ...keys])]);
    }
  };

  const toggleAction = (moduleKey, action) => {
    setModuleActions((prev) => {
      const current = prev[moduleKey] || { create: true, edit: true, delete: true };
      return {
        ...prev,
        [moduleKey]: {
          create: current.create !== false,
          edit: current.edit !== false,
          delete: current.delete !== false,
          [action]: !(current[action] !== false),
        },
      };
    });
  };

  const handleLoadRoleDefaults = () => {
    if (!user) return;
    setAllowedModules(getDefaultModulesForRole(user.role));
    setCanViewCosts(Boolean(DEFAULT_VIEW_COSTS_BY_ROLE[user.role]));
    setModuleActions({});
  };

  const handleSelectAll = () => {
    setAllowedModules([...ASSIGNABLE_MODULE_KEYS]);
  };

  const handleClearAll = () => {
    setAllowedModules([]);
  };

  const handleSave = async () => {
    if (!user) return;
    try {
      await updateUserPermissions({
        id: user._id,
        useCustomPermissions,
        allowedModules: useCustomPermissions ? allowedModules : [],
        canViewCosts: useCustomPermissions ? canViewCosts : null,
        moduleActions: useCustomPermissions ? moduleActions : {},
      }).unwrap();

      toast.success(
        useCustomPermissions
          ? `Custom permissions saved for ${user.name}`
          : `${user.name} reset to default "${user.role}" permissions`
      );
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to update permissions');
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ bgcolor: '#17304B', color: '#fff', pb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <SecurityIcon />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                Module Permissions — {user.name}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                {user.email}
              </Typography>
            </Box>
          </Box>
          <Chip
            label={`Base role: ${user.role === 'notes_only' ? 'Notes Only' : user.role}`}
            size="small"
            sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff', fontWeight: 600 }}
          />
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ bgcolor: '#f8fafc' }}>
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={useCustomPermissions}
                  onChange={(e) => setUseCustomPermissions(e.target.checked)}
                  color="primary"
                />
              }
              label={
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Enable Custom Module Permissions
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    When ON, this user can ONLY see and access the modules you turn on below. Changes apply automatically.
                  </Typography>
                </Box>
              }
            />
            {useCustomPermissions && (
              <Chip
                color="primary"
                label={`${allowedModules.length} / ${ASSIGNABLE_MODULE_KEYS.length} modules enabled`}
                sx={{ fontWeight: 600 }}
              />
            )}
          </Box>
        </Paper>

        {!useCustomPermissions ? (
          <Alert severity="info">
            This user currently follows the default permissions for the <strong>{user.role}</strong> role
            ({getDefaultModulesForRole(user.role).length} modules). Toggle <strong>Enable Custom Module Permissions</strong> above to choose exactly what they can see and use.
          </Alert>
        ) : (
          <>
            <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                <FormControlLabel
                  control={
                    <Switch
                      checked={canViewCosts}
                      onChange={(e) => setCanViewCosts(e.target.checked)}
                      color="success"
                    />
                  }
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CostIcon fontSize="small" color={canViewCosts ? 'success' : 'disabled'} />
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          Allow Viewing Prices & Costs
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          When OFF, prices, totals, and costs are stripped from API responses.
                        </Typography>
                      </Box>
                    </Box>
                  }
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={showWriteControls}
                      onChange={(e) => setShowWriteControls(e.target.checked)}
                      size="small"
                    />
                  }
                  label={<Typography variant="body2">Show Create / Edit / Delete controls</Typography>}
                />
              </Stack>

              <Divider sx={{ my: 1.5 }} />

              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }} justifyContent="space-between">
                <TextField
                  size="small"
                  placeholder="Search modules..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ minWidth: { xs: '100%', md: 240 } }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button size="small" variant="outlined" startIcon={<CheckAllIcon />} onClick={handleSelectAll}>
                    Select All
                  </Button>
                  <Button size="small" variant="outlined" color="warning" startIcon={<ClearAllIcon />} onClick={handleClearAll}>
                    Clear All
                  </Button>
                  <Button size="small" variant="outlined" color="secondary" startIcon={<ResetIcon />} onClick={handleLoadRoleDefaults}>
                    Load Role Defaults
                  </Button>
                </Stack>
              </Stack>
            </Paper>

            {filteredByGroup.map(({ groupName, items }) => {
              const enabledInGroup = items.filter((m) => allowedModules.includes(m.key)).length;
              const allInGroup = enabledInGroup === items.length;
              return (
                <Paper key={groupName} variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#17304B' }}>
                        {groupName}
                      </Typography>
                      <Chip
                        size="small"
                        label={`${enabledInGroup}/${items.length}`}
                        color={enabledInGroup > 0 ? 'primary' : 'default'}
                        variant={enabledInGroup > 0 ? 'filled' : 'outlined'}
                      />
                    </Box>
                    <Button size="small" onClick={() => toggleGroup(items)}>
                      {allInGroup ? 'Uncheck Group' : 'Check Group'}
                    </Button>
                  </Box>

                  <Grid container spacing={1.25}>
                    {items.map((mod) => {
                      const enabled = allowedModules.includes(mod.key);
                      const actions = moduleActions[mod.key] || { create: true, edit: true, delete: true };
                      return (
                        <Grid item xs={12} sm={6} key={mod.key}>
                          <Paper
                            variant="outlined"
                            sx={{
                              p: 1.25,
                              borderRadius: 1.5,
                              borderColor: enabled ? '#0D7C82' : 'divider',
                              bgcolor: enabled ? 'rgba(13, 124, 130, 0.06)' : '#fff',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <Box
                              sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', cursor: 'pointer' }}
                              onClick={() => toggleModule(mod.key)}
                            >
                              <Box sx={{ pr: 1 }}>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {mod.label}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.25 }}>
                                  {mod.description}
                                </Typography>
                              </Box>
                              <Switch
                                size="small"
                                checked={enabled}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleModule(mod.key)}
                                color="primary"
                              />
                            </Box>

                            {enabled && showWriteControls && (
                              <Box sx={{ display: 'flex', gap: 1, mt: 0.75, pt: 0.75, borderTop: '1px dashed rgba(0,0,0,0.12)' }}>
                                {['create', 'edit', 'delete'].map((act) => (
                                  <FormControlLabel
                                    key={act}
                                    sx={{ m: 0 }}
                                    control={
                                      <Checkbox
                                        size="small"
                                        checked={actions[act] !== false}
                                        onChange={() => toggleAction(mod.key, act)}
                                        sx={{ p: 0.25 }}
                                      />
                                    }
                                    label={
                                      <Typography variant="caption" sx={{ textTransform: 'capitalize', ml: 0.25 }}>
                                        {act}
                                      </Typography>
                                    }
                                  />
                                ))}
                              </Box>
                            )}
                          </Paper>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Paper>
              );
            })}

            <Alert severity="warning" sx={{ mt: 1 }}>
              <strong>Activity Log</strong> is permanently reserved for Super Administrators only.
              Granting <strong>User Management</strong> never lets another user modify Super Administrator accounts or edit permissions.
            </Alert>
          </>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={isLoading}
          startIcon={isLoading ? <CircularProgress size={16} color="inherit" /> : <SecurityIcon />}
          sx={{ bgcolor: '#17304B', '&:hover': { bgcolor: '#0f2338' } }}
        >
          {isLoading ? 'Saving...' : 'Save Permissions'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UserPermissionsDialog;
