import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { 
  Box, Typography, Container, IconButton, Button, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Select, MenuItem, FormControl, InputLabel, CircularProgress, Alert
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../../Contexts/AuthContext';
import { ApiService, LogEntry, CampaignPlayer } from '../../Services/api';
import { useI18n } from '../../i18n/LanguageContext';
import EmptyState from '../Common/EmptyState';

const SessionDetailsPage: React.FC = () => {
  const { campaignId, sessionNumber } = useParams<{ campaignId: string; sessionNumber: string }>();
  const { token } = useAuth();
  const { t } = useI18n();
  
  const sessionNum = parseInt(sessionNumber || '0');

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [players, setPlayers] = useState<CampaignPlayer[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  // Edit State
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);

  // Add State
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [newLogForm, setNewLogForm] = useState({
    characterName: '',
    action: 'causado',
    amount: 0
  });

  useEffect(() => {
    if (campaignId && sessionNum && token) {
      fetchData();
    }
  }, [campaignId, sessionNum, token]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [logsData, playersData] = await Promise.all([
        ApiService.getSessionLogs(campaignId!, sessionNum, token || undefined),
        ApiService.getPlayers(campaignId!, token || undefined)
      ]);
      setLogs(logsData);
      setPlayers(playersData);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (log: LogEntry) => {
    setEditingLog({ ...log });
    setOpenEditDialog(true);
  };

  const handleDeleteClick = async (id: string) => {
    if (window.confirm(t.logs.deleteConfirm)) {
      try {
        await ApiService.deleteLog(id, token || undefined);
        fetchData(); // Refresh logs
      } catch (err) {
        console.error(err);
        alert(t.logs.deleteError);
      }
    }
  };

  const handleSaveEdit = async () => {
    if (editingLog) {
      try {
        await ApiService.updateLog(
          editingLog.id,
          editingLog.characterName,
          editingLog.action,
          editingLog.amount,
          token || undefined
        );
        fetchData(); // Refresh logs
        setOpenEditDialog(false);
        setEditingLog(null);
      } catch (err) {
        console.error(err);
        alert(t.logs.updateError);
      }
    }
  };

  const handleAddLog = async () => {
    if (!campaignId) return;
    
    try {
      await ApiService.addLog(
        campaignId,
        sessionNum,
        newLogForm.characterName,
        newLogForm.action,
        newLogForm.amount,
        token || undefined
      );
      // Refresh logs
      const logsData = await ApiService.getSessionLogs(campaignId!, sessionNum, token || undefined);
      setLogs(logsData);
      setOpenAddDialog(false);
      // Reset form
      setNewLogForm({ characterName: '', action: 'causado', amount: 0 });
    } catch (err) {
      console.error(err);
      alert(t.logs.addError);
    }
  };

  if (!token) {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 3, md: 6 } }}>
        <Typography variant="h2" component="h1" sx={{ mb: 4 }}>{t.logs.sessionTitle(sessionNumber || '')}</Typography>
        <EmptyState title={t.details.signIn} />
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
      <Button component={Link} to={`/logs/${campaignId}`} color="inherit" startIcon={<ArrowBackIcon />} sx={{ ml: -2, mb: 2 }}>
        {t.logs.backToCampaign}
      </Button>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h2" component="h1">
          {t.logs.sessionTitle(sessionNumber || '')}
        </Typography>
        {logs.length > 0 && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenAddDialog(true)}>
            {t.logs.add}
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{t.logs.loadError}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      ) : logs.length === 0 ? (
        <EmptyState title={t.logs.noneForSession}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenAddDialog(true)}>
            {t.logs.add}
          </Button>
        </EmptyState>
      ) : (
        <TableContainer>
          <Table sx={{ '& th, & td': { px: { xs: 0.75, sm: 2 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>{t.logs.character}</TableCell>
                <TableCell>{t.logs.action}</TableCell>
                <TableCell align="right">{t.logs.amount}</TableCell>
                <TableCell align="right">{t.logs.actionsColumn}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell sx={{ fontWeight: 700 }}>{log.characterName}</TableCell>
                  <TableCell>{t.actions[log.action] || log.action}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{log.amount}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton size="small" aria-label={`${t.common.edit}: ${log.characterName}`} onClick={() => handleEditClick(log)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" aria-label={`${t.common.delete}: ${log.characterName}`} onClick={() => handleDeleteClick(log.id)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Edit Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)}>
        <DialogTitle>{t.logs.edit}</DialogTitle>
        <DialogContent>
          {editingLog && (
            <>
              <TextField
                select
                margin="dense"
                label={t.logs.characterName}
                fullWidth
                value={editingLog.characterName}
                onChange={(e) => setEditingLog({ ...editingLog, characterName: e.target.value })}
                SelectProps={{
                  native: true,
                }}
              >
                {players.map((player) => (
                  <option key={player.id} value={player.characterName}>
                    {player.characterName}
                  </option>
                ))}
              </TextField>
              <FormControl fullWidth margin="dense">
                <InputLabel>{t.logs.action}</InputLabel>
                <Select
                  value={editingLog.action}
                  label={t.logs.action}
                  onChange={(e) => setEditingLog({ ...editingLog, action: e.target.value })}
                >
                  {Object.entries(t.actions).map(([key, label]) => (
                    <MenuItem key={key} value={key}>{label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                margin="dense"
                label={t.logs.amount}
                type="number"
                fullWidth
                value={editingLog.amount}
                onChange={(e) => setEditingLog({ ...editingLog, amount: parseInt(e.target.value) || 0 })}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEditDialog(false)}>{t.common.cancel}</Button>
          <Button onClick={handleSaveEdit} variant="contained">{t.common.save}</Button>
        </DialogActions>
      </Dialog>

      {/* Add Dialog */}
      <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)}>
        <DialogTitle>{t.logs.addNew}</DialogTitle>
        <DialogContent>
          <TextField
            select
            autoFocus
            margin="dense"
            label={t.logs.characterName}
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={newLogForm.characterName}
            onChange={(e) => setNewLogForm({ ...newLogForm, characterName: e.target.value })}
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
          <FormControl fullWidth margin="dense">
            <InputLabel>{t.logs.action}</InputLabel>
            <Select
              value={newLogForm.action}
              label={t.logs.action}
              onChange={(e) => setNewLogForm({ ...newLogForm, action: e.target.value })}
            >
              {Object.entries(t.actions).map(([key, label]) => (
                <MenuItem key={key} value={key}>{label}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            margin="dense"
            label={t.logs.amount}
            type="number"
            fullWidth
            value={newLogForm.amount}
            onChange={(e) => setNewLogForm({ ...newLogForm, amount: parseInt(e.target.value) || 0 })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAddDialog(false)}>{t.common.cancel}</Button>
          <Button onClick={handleAddLog} variant="contained" disabled={!newLogForm.characterName}>{t.logs.addShort}</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SessionDetailsPage;
