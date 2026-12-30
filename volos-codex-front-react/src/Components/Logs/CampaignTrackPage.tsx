import React, { useState, useEffect } from 'react';
import {
  Alert, Box, Button, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, IconButton, InputLabel, Link as MuiLink, MenuItem, Select, TextField, Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Link } from 'react-router-dom';
import { useAuth } from '../../Contexts/AuthContext';
import { ApiService, Campaign, RpgSystem } from '../../Services/api';
import { useI18n } from '../../i18n/LanguageContext';
import EmptyState from '../Common/EmptyState';
import CampaignCover from './CampaignCover';

const CampaignTrackPage: React.FC = () => {
  const { user, token } = useAuth();
  const { t } = useI18n();
  const systemLabels: Record<number, string> = {
    [RpgSystem.DnD2024]: t.systems.dnd2024,
    [RpgSystem.DnD5]: t.systems.dnd5,
    [RpgSystem.Daggerheart]: t.systems.daggerheart,
    [RpgSystem.ReinosDeFerro]: t.systems.ironKingdoms,
  };
  const guildId = user?.email || 'default-guild';

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  // Create/Edit Dialog State
  const [openDialog, setOpenDialog] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentCampaign, setCurrentCampaign] = useState<Partial<Campaign>>({ name: '', system: RpgSystem.DnD5 });
  const [playersInput, setPlayersInput] = useState<string>(''); // Comma separated for now
  const [gmEmailInput, setGmEmailInput] = useState<string>('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);

  useEffect(() => {
    if (token) {
      fetchCampaigns();
    }
  }, [token, guildId]);

  const fetchCampaigns = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getCampaigns(guildId, token || undefined);
      setCampaigns(data);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClick = () => {
    setIsEditing(false);
    setCurrentCampaign({ name: '', system: RpgSystem.DnD5 });
    setPlayersInput('');
    setGmEmailInput(user?.email || '');
    setSelectedImage(null);
    setOpenDialog(true);
  };

  const handleEditClick = (campaign: Campaign) => {
    setIsEditing(true);
    setCurrentCampaign(campaign);
    setSelectedImage(null);
    // Fetch players for this campaign to populate input
    fetchPlayers(campaign.id);
    setOpenDialog(true);
  };

  const handleDeleteClick = async (campaignId: string) => {
    if (window.confirm(t.campaigns.deleteConfirm)) {
      try {
        await ApiService.deleteCampaign(campaignId, token || undefined);
        fetchCampaigns(); // Refresh
      } catch (err) {
        console.error(err);
        alert(t.campaigns.deleteError);
      }
    }
  };

  const fetchPlayers = async (campaignId: string) => {
    try {
      const players = await ApiService.getPlayers(campaignId, token || undefined);
      setPlayersInput(players.map(p => p.characterName).join(', '));
    } catch (err) {
      console.error("Failed to fetch players", err);
      setPlayersInput('');
    }
  };

  const handleSave = async () => {
    try {
      const players = playersInput.split(',').map(s => s.trim()).filter(s => s);

      if (isEditing && currentCampaign.id) {
        // Edit Mode: Add new players
        for (const player of players) {
          try {
            await ApiService.addPlayer(currentCampaign.id, player, token || undefined);
          } catch (e) {
            console.log(`Skipping player ${player} (likely exists)`);
          }
        }
        if (selectedImage) {
          await ApiService.uploadCampaignImage(currentCampaign.id, selectedImage, token || undefined);
        }
      } else {
        // Create Mode
        const newCamp = await ApiService.createCampaign(
          guildId, 
          currentCampaign.name || t.campaigns.newCampaign, 
          currentCampaign.system ?? RpgSystem.DnD5, 
          gmEmailInput || undefined,
          token || undefined
        );
        
        // Add Players
        for (const player of players) {
          try {
            await ApiService.addPlayer(newCamp.id, player, token || undefined);
          } catch (e) {
             console.error(`Failed to add player ${player}`, e);
          }
        }

        if (selectedImage) {
          await ApiService.uploadCampaignImage(newCamp.id, selectedImage, token || undefined);
        }
        
        setCampaigns([...campaigns, newCamp]);
      }
      setOpenDialog(false);
      fetchCampaigns(); // Refresh
    } catch (err) {
      console.error(err);
      alert(t.campaigns.saveError);
    }
  };

  const isGameMaster = (campaign: Campaign) => {
    if (!user) return false;
    // Check strictly against email
    return campaign.gameMasterId === user.email;
  };

  if (!user) {
    return (
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
        <Typography variant="h2" component="h1" sx={{ mb: 4 }}>{t.campaigns.title}</Typography>
        <EmptyState title={t.campaigns.signIn} />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h2" component="h1">{t.campaigns.title}</Typography>
        {campaigns.length > 0 && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleCreateClick}>
            {t.campaigns.newCampaign}
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{t.campaigns.loadError}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
          <CircularProgress />
        </Box>
      ) : campaigns.length === 0 ? (
        <EmptyState title={t.campaigns.none}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleCreateClick}>
            {t.campaigns.createFirst}
          </Button>
        </EmptyState>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', columnGap: 4, rowGap: 5 }}>
          {campaigns.map((campaign) => (
            <Box key={campaign.id} component="article" sx={{ position: 'relative' }}>
              <CampaignCover name={campaign.name} system={campaign.system} imageUrl={campaign.imageUrl} />
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, mt: 1.5 }}>
                <Typography variant="h5" component="h2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  {/* The link covers the whole campaign; the buttons sit above it. */}
                  <MuiLink
                    component={Link}
                    to={`/logs/${campaign.id}`}
                    color="inherit"
                    underline="hover"
                    sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 } }}
                  >
                    {campaign.name}
                  </MuiLink>
                </Typography>
                {isGameMaster(campaign) && (
                  <Box sx={{ position: 'relative', zIndex: 1, whiteSpace: 'nowrap' }}>
                    <IconButton size="small" aria-label={`${t.common.edit}: ${campaign.name}`} onClick={() => handleEditClick(campaign)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" aria-label={`${t.common.delete}: ${campaign.name}`} onClick={() => handleDeleteClick(campaign.id)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                )}
              </Box>
              <Typography variant="body2" sx={{ mt: 0.5 }}>{systemLabels[campaign.system] || t.systems.unknown}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {t.campaigns.gm}: {campaign.gameMasterId}
              </Typography>
            </Box>
          ))}
        </Box>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{isEditing ? t.campaigns.editCampaign : t.campaigns.newCampaign}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label={t.campaigns.name}
            fullWidth
            variant="outlined"
            value={currentCampaign.name}
            onChange={(e) => setCurrentCampaign({ ...currentCampaign, name: e.target.value })}
            sx={{ mb: 2 }}
            disabled={isEditing}
            helperText={isEditing ? t.campaigns.nameLocked : ""}
          />
          
          {!isEditing && (
            <>
              <FormControl fullWidth margin="dense" sx={{ mb: 2 }}>
                <InputLabel>{t.campaigns.rpgSystem}</InputLabel>
                <Select
                  value={currentCampaign.system ?? RpgSystem.DnD5}
                  label={t.campaigns.rpgSystem}
                  onChange={(e) => setCurrentCampaign({ ...currentCampaign, system: Number(e.target.value) })}
                >
                  {Object.entries(systemLabels).map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                margin="dense"
                label={t.campaigns.gmEmail}
                fullWidth
                variant="outlined"
                value={gmEmailInput}
                onChange={(e) => setGmEmailInput(e.target.value)}
                helperText={t.campaigns.gmEmailHelp}
                sx={{ mb: 2 }}
              />
            </>
          )}

          <Button
            component="label"
            variant="outlined"
            sx={{ mt: 1, mb: 2 }}
          >
            {selectedImage ? selectedImage.name : t.campaigns.chooseImage}
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setSelectedImage(e.target.files?.[0] || null)}
            />
          </Button>
          <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 2 }}>
            {t.campaigns.imageHelp}
          </Typography>

          <TextField
            margin="dense"
            label={t.campaigns.players}
            fullWidth
            variant="outlined"
            value={playersInput}
            onChange={(e) => setPlayersInput(e.target.value)}
            helperText={t.campaigns.playersHelp}
            multiline
            rows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>{t.common.cancel}</Button>
          <Button onClick={handleSave} variant="contained">{t.common.save}</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default CampaignTrackPage;
