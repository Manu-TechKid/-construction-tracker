import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { 
  Box, 
  Button, 
  Card, 
  CardContent, 
  Chip, 
  Container, 
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton, 
  Paper, 
  Tab, 
  Tabs, 
  Typography, 
  useTheme,
  Breadcrumbs,
  Link,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  CircularProgress,
  Tooltip,
  Badge,
  Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import {
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Apartment as BuildingIcon,
  Home as ApartmentIcon,
  Info as InfoIcon,
  LocationOn as LocationIcon,
  CalendarToday as CalendarIcon,
  Description as DescriptionIcon,
  Notifications as ReminderIcon,
  PhotoCamera as PhotoCameraIcon,
  MonetizationOn as PricingIcon,
  MeetingRoom as CommonAreaIcon,
  FormatPaint as PaintIcon,
  FolderOpen as DocumentsIcon,
  Business as CompanyIcon,
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import ApartmentForm from '../../components/apartments/ApartmentForm';
import CommonAreasTab from '../../components/buildings/CommonAreasTab';
import PaintSpecsTab from '../../components/buildings/PaintSpecsTab';
import BuildingDocumentsTab from '../../components/buildings/BuildingDocumentsTab';
import BuildingFinancialSummaryCard from '../../components/buildings/BuildingFinancialSummaryCard';
import { useAuth } from '../../hooks/useAuth';
import { 
  useGetBuildingQuery,
  useDeleteApartmentMutation 
} from '../../features/buildings/buildingsApiSlice';
import { formatDate } from '../../utils/dateUtils';
import RemindersTab from './RemindersTab';
import BuildingPricingRedirect from './BuildingPricingRedirect';

// Tab components
const BuildingInfoTab = ({ building }) => {
  const theme = useTheme();
  
  const infoItems = [
    { 
      icon: <InfoIcon color="primary" />, 
      primary: 'Status', 
      secondary: (
        <Chip 
          label={building.status || 'Active'} 
          color={building.status === 'active' ? 'success' : 'default'}
          size="small"
        />
      ) 
    },
    { 
      icon: <LocationIcon color="primary" />, 
      primary: 'Address', 
      secondary: building.address || 'Not specified' 
    },
    ...(building.managementCompany?.name ? [{
      icon: <CompanyIcon color="primary" />,
      primary: 'Management Company',
      secondary: `${building.managementCompany.name}${building.managementCompany.paymentTerms ? ` • ${building.managementCompany.paymentTerms.replace('_', ' ').toUpperCase()}` : ''}`
    }] : []),
    { 
      icon: <CalendarIcon color="primary" />, 
      primary: 'Created', 
      secondary: formatDate(building.createdAt, 'full') 
    },
    { 
      icon: <DescriptionIcon color="primary" />, 
      primary: 'Description', 
      secondary: building.description || 'No description available'
    },
  ];

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Building Information
      </Typography>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <List>
          {infoItems.map((item, index) => (
            <ListItem key={index}>
              <ListItemAvatar>
                <Avatar sx={{ bgcolor: theme.palette.background.default }}>
                  {item.icon}
                </Avatar>
              </ListItemAvatar>
              <ListItemText 
                primary={item.primary}
                primaryTypographyProps={{ variant: 'subtitle2' }}
                secondary={item.secondary}
                secondaryTypographyProps={{ variant: 'body2' }}
              />
            </ListItem>
          ))}
        </List>
      </Paper>
    </Box>
  );
};

const ApartmentsTab = ({ building }) => {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [apartmentToDelete, setApartmentToDelete] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  
  const [deleteApartment] = useDeleteApartmentMutation();
  const { refetch: refetchBuilding } = useGetBuildingQuery(building._id);
  
  const handleViewApartmentReminders = (apartmentId, apartmentNumber) => {
    // Update URL with apartment ID and switch to reminders tab
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.set('apartment', apartmentId);
    window.location.hash = '#reminders';
    window.history.replaceState(null, '', `?${searchParams.toString()}#reminders`);
    
    // Force a reload to update the apartment context
    window.location.reload();
  };
  
  const handleAddApartment = () => {
    setSelectedApartment(null);
    setIsFormOpen(true);
  };
  
  const handleEditApartment = (apartment) => {
    setSelectedApartment(apartment);
    setIsFormOpen(true);
  };
  
  const handleDeleteClick = (apartment) => {
    setApartmentToDelete(apartment);
    setDeleteConfirmOpen(true);
  };
  
  const handleDeleteConfirm = async () => {
    if (!apartmentToDelete) return;
    
    try {
      await deleteApartment({
        buildingId: building._id,
        apartmentId: apartmentToDelete._id
      }).unwrap();
      // Success will be handled by the invalidation in the mutation
    } catch (err) {
      console.error('Failed to delete apartment:', err);
    } finally {
      setDeleteConfirmOpen(false);
      setApartmentToDelete(null);
    }
  };
  
  const handleFormClose = (shouldRefresh) => {
    setIsFormOpen(false);
    setSelectedApartment(null);
    
    if (shouldRefresh) {
      // Force a refresh of the building data to get the latest apartments
      refetchBuilding();
      setRefreshKey(prev => prev + 1); // Force re-render
    }
  };

  const columns = [
    { 
      field: 'number', 
      headerName: 'Apartment', 
      flex: 1,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <ApartmentIcon sx={{ mr: 1, color: 'primary.main' }} />
          <Box>
            <Typography variant="body2" fontWeight="medium">
              {params.row.number}
              {params.row.block && ` (Block ${params.row.block})`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {params.row.type ? params.row.type.charAt(0).toUpperCase() + params.row.type.slice(1) : 'N/A'}
              {params.row.area && ` • ${params.row.area} m²`}
            </Typography>
          </Box>
        </Box>
      ),
    },
    { 
      field: 'floor', 
      headerName: 'Floor', 
      width: 100,
      renderCell: (params) => (
        <Chip 
          label={`Floor ${params.value || 'N/A'}`} 
          size="small" 
          variant="outlined"
        />
      ),
    },
    { 
      field: 'status', 
      headerName: 'Status', 
      width: 140,
      renderCell: (params) => {
        const status = params.value || 'vacant';
        const statusMap = {
          occupied: { label: 'Occupied', color: 'success' },
          vacant: { label: 'Vacant', color: 'default' },
          under_renovation: { label: 'Under Renovation', color: 'warning' },
          reserved: { label: 'Reserved', color: 'info' },
        };
        
        const statusConfig = statusMap[status] || { label: status, color: 'default' };
        
        return (
          <Chip
            label={statusConfig.label}
            color={statusConfig.color}
            size="small"
            variant="outlined"
          />
        );
      },
    },
    { 
      field: 'details', 
      headerName: 'Details', 
      width: 150,
      renderCell: (params) => (
        <Box>
          <Typography variant="body2">
            {params.row.bedrooms || 0} bd • {params.row.bathrooms || 0} ba
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {params.row.area || 'N/A'} m²
          </Typography>
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 200,
      sortable: false,
      renderCell: (params) => (
        <Box display="flex" gap={1}>
          <Tooltip title="View Reminders">
            <IconButton 
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                handleViewApartmentReminders(params.row._id, params.row.number);
              }}
            >
              <ReminderIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          
          {hasPermission(['update:apartments']) && (
            <>
              <Tooltip title="Edit Apartment">
                <IconButton 
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEditApartment(params.row);
                  }}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Delete Apartment">
                <IconButton 
                  size="small"
                  color="error"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteClick(params.row);
                  }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6" component="span" sx={{ mr: 2 }}>
            Apartments
          </Typography>
          <Chip 
            label={`${building.apartments?.length || 0} total`} 
            size="small" 
            variant="outlined"
            color="default"
          />
        </Box>
        
        {hasPermission(['create:apartments']) && (
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={handleAddApartment}
          >
            Add Apartment
          </Button>
        )}
      </Box>
      
      <Box sx={{ height: 500, width: '100%' }}>
        <DataGrid
          rows={building.apartments || []}
          columns={columns}
          pageSize={10}
          rowsPerPageOptions={[10, 25, 50]}
          disableSelectionOnClick
          disableColumnMenu
          hideFooterSelectedRowCount
          getRowId={(row) => row._id}
          sx={{
            '& .MuiDataGrid-columnHeaders': {
              backgroundColor: theme.palette.background.default,
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
            '& .MuiDataGrid-cell': {
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
            '& .MuiDataGrid-row': {
              cursor: 'pointer',
              '&:hover': {
                backgroundColor: theme.palette.action.hover,
              },
            },
          }}
          onRowClick={(params) => handleEditApartment(params.row)}
          components={{
            NoRowsOverlay: () => (
              <Box
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 4,
                }}
              >
                <ApartmentIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
                <Typography variant="body1" color="text.secondary" gutterBottom>
                  No apartments found for this building
                </Typography>
                {hasPermission(['create:apartments']) && (
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={handleAddApartment}
                    sx={{ mt: 1 }}
                  >
                    Add First Apartment
                  </Button>
                )}
              </Box>
            ),
          }}
        />
      </Box>
      
      {/* Apartment Form Dialog */}
      {building && (
        <ApartmentForm
          key={`apartment-form-${refreshKey}`}
          open={isFormOpen}
          onClose={handleFormClose}
          buildingId={building._id}
          apartment={selectedApartment}
        />
      )}
      
      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Delete Apartment</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete apartment {apartmentToDelete?.number}? 
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
          <Button 
            onClick={handleDeleteConfirm} 
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};


const BuildingDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  // Get apartment ID from URL if present
  const [apartmentId, setApartmentId] = useState(null);
  const canManagePricing = hasPermission(['manage:system']) || hasPermission(['view:costs']) || hasPermission(['update:buildings']);
  
  useEffect(() => {
    // Check URL for apartment ID
    const params = new URLSearchParams(window.location.search);
    const aptId = params.get('apartment');
    if (aptId) {
      setApartmentId(aptId);
    }
  }, []);

  const canEditBuilding = hasPermission('update:buildings');

  const [activeTab, setActiveTab] = useState(() => {
    const hash = window.location.hash;
    if (hash === '#apartments') return 1;
    if (hash === '#common-areas') return 2;
    if (hash === '#paint-specs') return 3;
    if (hash === '#documents') return 4;
    if (hash === '#pricing' && canManagePricing) return 5;
    if (hash === '#reminders' || hash === '#work-orders') return canManagePricing ? 6 : 5;
    return 0;
  });
  
  // Fetch building data
  const { 
    data: buildingData, 
    isLoading, 
    isError, 
    error,
    refetch: refetchBuilding 
  } = useGetBuildingQuery(id);
  
  const building = buildingData?.data || buildingData;

  const tabs = useMemo(() => {
    if (!building) {
      return [];
    }

    const computedTabs = [];

    computedTabs.push({
      label: 'Info',
      icon: <InfoIcon />,
      component: <BuildingInfoTab building={building} />,
      hash: '#info',
    });

    computedTabs.push({
      label: `Apartments (${building.apartments?.length || 0})`,
      icon: <ApartmentIcon />,
      component: <ApartmentsTab building={building} />,
      hash: '#apartments',
      onEnter: () => refetchBuilding(),
    });

    computedTabs.push({
      label: `Common Areas (${building.commonAreas?.length || 0})`,
      icon: <CommonAreaIcon />,
      component: <CommonAreasTab building={building} canEdit={canEditBuilding} />,
      hash: '#common-areas',
      onEnter: () => refetchBuilding(),
    });

    computedTabs.push({
      label: `Paint & Finishes (${building.paintSpecs?.length || 0})`,
      icon: <PaintIcon />,
      component: <PaintSpecsTab building={building} canEdit={canEditBuilding} />,
      hash: '#paint-specs',
      onEnter: () => refetchBuilding(),
    });

    computedTabs.push({
      label: `Documents (${building.documents?.length || 0})`,
      icon: <DocumentsIcon />,
      component: <BuildingDocumentsTab building={building} canEdit={canEditBuilding} />,
      hash: '#documents',
      onEnter: () => refetchBuilding(),
    });

    if (canManagePricing) {
      computedTabs.push({
        label: 'Pricing',
        icon: <PricingIcon />,
        component: <BuildingPricingRedirect buildingId={id} building={building} />,
        hash: '#pricing',
      });
    }

    computedTabs.push({
      label: apartmentId ? 'Apartment Reminders' : 'Reminders',
      icon: building.reminders?.length > 0 ? (
        <Badge badgeContent={building.reminders.length} color="error">
          <ReminderIcon />
        </Badge>
      ) : (
        <ReminderIcon />
      ),
      component: <RemindersTab buildingId={id} apartmentId={apartmentId} />,
      badge: building.reminders?.length > 0 ? building.reminders.length : null,
      hidden: apartmentId && activeTab !== computedTabs.length,
      hash: '#reminders',
    });

    return computedTabs;
  }, [apartmentId, building, canManagePricing, canEditBuilding, id, refetchBuilding, activeTab]);

  useEffect(() => {
    if (!building) return;
    if (tabs.length === 0) return;
    if (activeTab >= tabs.length) {
      setActiveTab(Math.max(tabs.length - 1, 0));
    }
  }, [activeTab, tabs, building]);

  // Loading state
  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  // Error state
  if (isError || !building) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Alert severity="error">
          {error?.message || 'Building not found'}
        </Alert>
      </Container>
    );
  }
  
  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    const nextTab = tabs[newValue];
    if (nextTab?.onEnter) {
      nextTab.onEnter();
    }
    const nextHash = nextTab?.hash || '';
    window.history.replaceState(null, '', `${window.location.pathname}${nextHash}`);
  };
  
  // Handle edit building
  const handleEditBuilding = () => {
    navigate(`/buildings/${id}/edit`);
  };
  
  // Render tabs
  return (
    <Container maxWidth="lg" sx={{ mt: 2, mb: 4 }}>
      <Box sx={{ mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(-1)}
          sx={{ mb: 1 }}
        >
          Back
        </Button>
        
        <Breadcrumbs aria-label="breadcrumb" sx={{ mb: 2 }}>
          <Link component={RouterLink} to="/buildings" color="inherit">
            Buildings
          </Link>
          <Typography color="text.primary">{building.name || 'Loading...'}</Typography>
        </Breadcrumbs>
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <BuildingIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
            <Box>
              <Typography variant="h4" component="h1">
                {building.name}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                {building.address}
              </Typography>
              {building.managementCompany?.name && (
                <Chip
                  icon={<CompanyIcon fontSize="small" />}
                  label={building.managementCompany.name}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ mt: 0.75 }}
                  onClick={() => navigate('/management-companies')}
                />
              )}
            </Box>
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<PhotoCameraIcon />}
              onClick={() => navigate(`/buildings/${building._id}/site-visit`)}
            >
              Site Visit
            </Button>
            
            {hasPermission('update:buildings') && (
              <Button
                variant="contained"
                color="primary"
                startIcon={<EditIcon />}
                onClick={handleEditBuilding}
              >
                Edit Building
              </Button>
            )}
          </Box>
        </Box>

        {canManagePricing && <BuildingFinancialSummaryCard buildingId={building._id} />}
        
        <Card variant="outlined">
          <CardContent sx={{ p: 0 }}>
            <Tabs 
              value={activeTab} 
              onChange={handleTabChange} 
              aria-label="building details tabs"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
            >
              {tabs.map((tab, index) => (
                <Tab 
                  key={index}
                  icon={tab.icon}
                  label={
                    <Box display="flex" alignItems="center">
                      <Box>{tab.label}</Box>
                      {tab.badge && (
                        <Chip 
                          label={tab.badge} 
                          size="small" 
                          color="error" 
                          sx={{ 
                            ml: 1, 
                            height: 20, 
                            fontSize: '0.7rem',
                            '& .MuiChip-label': {
                              px: 0.5
                            }
                          }} 
                        />
                      )}
                    </Box>
                  }
                  sx={{
                    display: tab.hidden ? 'none' : 'flex',
                    minHeight: 48,
                    '&.Mui-selected': {
                      color: 'primary.main',
                      fontWeight: 'medium',
                    },
                  }}
                />
              ))}
            </Tabs>
            
            <Box sx={{ p: 3 }}>
              {tabs[activeTab].component}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
};

export default BuildingDetails;
