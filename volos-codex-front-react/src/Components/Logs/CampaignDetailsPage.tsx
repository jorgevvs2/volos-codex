import React, { useState, useEffect } from 'react';
import {
  Alert, Box, Button, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Link as MuiLink, TextField, Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../Contexts/AuthContext';
import { ApiService, SessionSummary, LogEntry, MvpData, CampaignPlayer, Campaign } from '../../Services/api';
import { useI18n } from '../../i18n/LanguageContext';
import EmptyState from '../Common/EmptyState';

const CampaignDetailsPage: React.FC = () => {
  const { campaignId } = useParams<{ campaignId: string }>();
  const { user, token } = useAuth();
  const { t } = useI18n();
  
  // --- State ---
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [summaries, setSummaries] = useState<SessionSummary[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [mvps, setMvps] = useState<MvpData[]>([]);
  const [players, setPlayers] = useState<CampaignPlayer[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);

  // Dialog States
  const [openSessionDialog, setOpenSessionDialog] = useState(false);
  const [openLogDialog, setOpenLogDialog] = useState(false);
  const [openLogsViewDialog, setOpenLogsViewDialog] = useState(false);

  // Form States
  const [sessionForm, setSessionForm] = useState<SessionSummary>({ sessionNumber: 0, title: '', description: '' });
  const [logForm, setLogForm] = useState<Omit<LogEntry, 'id'>>({ sessionNumber: 1, characterName: '', action: 'causado', amount: 0 });
  const [isEditingSession, setIsEditingSession] = useState(false);

  // --- Effects ---
  useEffect(() => {
    if (campaignId && token) {
      fetchCampaignData(campaignId);
    }
  }, [campaignId, token]);

  // --- API Calls ---
  const fetchCampaignData = async (id: string) => {
    setLoading(true);
    try {
      const [campData, summariesData, mvpsData, logsData, playersData] = await Promise.all([
        ApiService.getCampaign(id, token || undefined),
        ApiService.getSessionSummaries(id, token || undefined),
        ApiService.getMvps(id, token || undefined),
        ApiService.getAllLogs(id, token || undefined),
        ApiService.getPlayers(id, token || undefined)
      ]);
      setCampaign(campData);
      setSummaries(summariesData);
      setMvps(mvpsData);
      setLogs(logsData);
      setPlayers(playersData);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  // --- Helpers ---
  const isGameMaster = () => {
    if (!user || !campaign) return false;
    return campaign.gameMasterId === user.email || campaign.gameMasterId === user.id || !campaign.gameMasterId;
  };

  // --- Handlers ---

  const handleSaveSession = async () => {
    if (!campaignId) return;
    try {
      await ApiService.createOrUpdateSession(
        campaignId, 
        sessionForm.sessionNumber, 
        sessionForm.title, 
        sessionForm.description, 
        token || undefined
      );
      // Refresh data
      fetchCampaignData(campaignId);
      setOpenSessionDialog(false);
    } catch (err) {
      console.error(err);
      alert(t.details.saveSessionError);
    }
  };

  const handleAddLog = async () => {
    if (!campaignId) return;
    try {
      await ApiService.addLog(
        campaignId,
        logForm.sessionNumber,
        logForm.characterName,
        logForm.action,
        logForm.amount,
        token || undefined
      );
      // Refresh data
      fetchCampaignData(campaignId);
      setOpenLogDialog(false);
    } catch (err) {
      console.error(err);
      alert(t.logs.addError);
    }
  };

  const handleEditSessionClick = (session: SessionSummary) => {
    setSessionForm(session);
    setIsEditingSession(true);
    setOpenSessionDialog(true);
  };

  const handleDeleteSessionClick = async (sessionNumber: number) => {
    if (window.confirm(t.details.deleteSessionConfirm(sessionNumber))) {
      if (!campaignId) return;
      try {
        await ApiService.deleteSession(campaignId, sessionNumber, token || undefined);
        fetchCampaignData(campaignId);
      } catch (err) {
        console.error(err);
        alert(t.details.deleteSessionError);
      }
    }
  };

  const handleNewSessionClick = () => {
    const nextSessionNum = summaries.length > 0 ? Math.max(...summaries.map(s => s.sessionNumber)) + 1 : 1;
    setSessionForm({ sessionNumber: nextSessionNum, title: '', description: '' });
    setIsEditingSession(false);
    setOpenSessionDialog(true);
  };

  if (!user) {
    return (
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
        <Typography variant="h2" component="h1" sx={{ mb: 4 }}>{t.details.fallbackTitle}</Typography>
        <EmptyState title={t.details.signIn} />
      </Container>
    );
  }

  const chapters = [...summaries].sort((a, b) => b.sessionNumber - a.sessionNumber);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Button component={Link} to="/logs" color="inherit" startIcon={<ArrowBackIcon />} sx={{ ml: -2, mb: 2 }}>
        {t.details.back}
      </Button>

      <Typography variant="h1" sx={{ fontSize: { xs: '3.25rem', md: '5rem' }, overflowWrap: 'anywhere', mb: { xs: 3, md: 5 } }}>
        {campaign?.name || t.details.fallbackTitle}
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{t.details.loadError}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 320px' }, gap: { xs: 5, md: 6 }, alignItems: 'start' }}>
          {/* Sessions, as the chapters of the campaign */}
          <Box component="section">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h4" component="h2">{t.details.chronicles}</Typography>
              {isGameMaster() && (
                <Button variant="contained" startIcon={<AddIcon />} onClick={handleNewSessionClick}>
                  {t.details.newSession}
                </Button>
              )}
            </Box>

            {chapters.length > 0 ? chapters.map((session) => (
              <Box
                key={session.sessionNumber}
                component="article"
                sx={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: { xs: '48px minmax(0, 1fr)', sm: '80px minmax(0, 1fr) auto' },
                  columnGap: { xs: 1.5, sm: 2 },
                  py: 3,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Typography aria-hidden="true" sx={{ typography: 'h2', color: 'primary.main', fontSize: { xs: '2.75rem', sm: '4rem' }, lineHeight: 0.85, mt: '-0.12em' }}>
                  {session.sessionNumber}
                </Typography>
                <Box>
                  <Typography variant="h6" component="h3">
                    <MuiLink
                      component={Link}
                      to={`/logs/${campaignId}/sessions/${session.sessionNumber}`}
                      color="inherit"
                      underline="hover"
                      aria-label={`${t.details.session(session.sessionNumber)}: ${session.title}`}
                      sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 } }}
                    >
                      {session.title || t.details.session(session.sessionNumber)}
                    </MuiLink>
                  </Typography>
                  <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: '65ch', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {session.description}
                  </Typography>
                </Box>
                {isGameMaster() && (
                  <Box sx={{ position: 'relative', zIndex: 1, gridColumn: { xs: 2, sm: 'auto' }, ml: { xs: -0.75, sm: 0 }, whiteSpace: 'nowrap' }}>
                    <IconButton size="small" aria-label={`${t.common.edit}: ${t.details.session(session.sessionNumber)}`} onClick={() => handleEditSessionClick(session)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" aria-label={`${t.common.delete}: ${t.details.session(session.sessionNumber)}`} onClick={() => handleDeleteSessionClick(session.sessionNumber)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                )}
              </Box>
            )) : (
              <EmptyState title={t.details.noSessions} />
            )}
          </Box>

          {/* Highlights */}
          <Box component="section" sx={{ bgcolor: 'codex.cover', color: 'codex.onCover', borderRadius: 1, p: 3 }}>
            <Typography variant="h4" component="h2" sx={{ color: 'codex.brass', mb: 2 }}>{t.details.hallOfFame}</Typography>
            {mvps.length > 0 ? (
              <Box component="dl" sx={{ m: 0 }}>
                {mvps.map((mvp) => (
                  <Box key={mvp.action} sx={{ mb: 2 }}>
                    <Typography component="dt" variant="body2" sx={{ color: 'codex.onCoverMuted' }}>
                      {t.actions[mvp.action] || mvp.action}
                    </Typography>
                    <Box component="dd" sx={{ m: 0, display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: '1.1875rem', fontWeight: 700 }}>
                      <span>{mvp.players.join(', ')}</span>
                      <span>{mvp.amount}</span>
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography sx={{ color: 'codex.onCoverMuted' }}>{t.details.noLogsYet}</Typography>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 3 }}>
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenLogDialog(true)}>
                {t.logs.add}
              </Button>
              <Button color="inherit" onClick={() => setOpenLogsViewDialog(true)}>
                {t.details.viewAllLogs}
              </Button>
            </Box>
          </Box>
        </Box>
      )}

      {/* --- Dialogs --- */}

      {/* Session Dialog */}
      <Dialog open={openSessionDialog} onClose={() => setOpenSessionDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{isEditingSession ? t.details.editSession : t.details.newSession}</DialogTitle>
        <DialogContent>
          <TextField
            margin="dense"
            label={t.details.sessionNumber}
            type="number"
            fullWidth
            value={sessionForm.sessionNumber}
            onChange={(e) => setSessionForm({ ...sessionForm, sessionNumber: parseInt(e.target.value) || 0 })}
            disabled={isEditingSession} // Usually don't change ID on edit
          />
          <TextField
            margin="dense"
            label={t.details.sessionTitle}
            fullWidth
            value={sessionForm.title}
            onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
          />
          <TextField
            margin="dense"
            label={t.details.description}
            fullWidth
            multiline
            rows={4}
            value={sessionForm.description}
            onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenSessionDialog(false)}>{t.common.cancel}</Button>
          <Button onClick={handleSaveSession} variant="contained">{t.common.save}</Button>
        </DialogActions>
      </Dialog>

      {/* Add Log Dialog */}
      <Dialog open={openLogDialog} onClose={() => setOpenLogDialog(false)}>
        <DialogTitle>{t.details.addSessionLog}</DialogTitle>
        <DialogContent>
          <TextField
            margin="dense"
            label={t.details.sessionNumber}
            type="number"
            fullWidth
            value={logForm.sessionNumber}
            onChange={(e) => setLogForm({ ...logForm, sessionNumber: parseInt(e.target.value) || 0 })}
          />
          <TextField
            select
            margin="dense"
            label={t.logs.characterName}
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={logForm.characterName}
            onChange={(e) => setLogForm({ ...logForm, characterName: e.target.value })}
            SelectProps={{
              native: true,
            }}
          >
            <option value="" disabled>{t.logs.selectCharacter}</option>
            {players.map((player) => (
              <option key={player.id} value={player.characterName}>
                {player.characterName}
              </option>
            ))}
          </TextField>
          <TextField
            select
            margin="dense"
            label={t.logs.action}
            fullWidth
            value={logForm.action}
            onChange={(e) => setLogForm({ ...logForm, action: e.target.value })}
            SelectProps={{
              native: true,
            }}
          >
            {Object.entries(t.actions).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </TextField>
          <TextField
            margin="dense"
            label={t.logs.amount}
            type="number"
            fullWidth
            value={logForm.amount}
            onChange={(e) => setLogForm({ ...logForm, amount: parseInt(e.target.value) || 0 })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenLogDialog(false)}>{t.common.cancel}</Button>
          <Button onClick={handleAddLog} variant="contained" disabled={!logForm.characterName}>{t.logs.add}</Button>
        </DialogActions>
      </Dialog>

      {/* View All Logs Dialog */}
      <Dialog open={openLogsViewDialog} onClose={() => setOpenLogsViewDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>{t.details.allLogs}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ maxHeight: '60vh', overflow: 'auto' }}>
            {logs.length === 0 ? (
              <Typography>{t.details.noLogsFound}</Typography>
            ) : (
              logs.map((log) => (
                <Box key={log.id} sx={{ display: 'flex', justifyContent: 'space-between', p: 1, gap: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography>
                    <strong>{t.details.sessionShort(log.sessionNumber)}:</strong> {log.characterName}
                  </Typography>
                  <Typography>
                    {t.actions[log.action] || log.action}: <strong>{log.amount}</strong>
                  </Typography>
                </Box>
              ))
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenLogsViewDialog(false)}>{t.common.close}</Button>
        </DialogActions>
      </Dialog>

    </Container>
  );
};

export default CampaignDetailsPage;
