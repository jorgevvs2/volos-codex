import React from 'react';
import { Box, Button, Drawer, IconButton, List, ListItem, ListItemButton, ListItemText, Typography, useMediaQuery, useTheme } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { useI18n } from '../../i18n/LanguageContext';

interface ChatSession {
  id: string;
  title: string;
  timestamp: Date;
}

interface ChatHistorySidebarProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  isOpen: boolean;
  onClose: () => void;
  drawerWidth?: number;
}

const ChatHistorySidebar: React.FC<ChatHistorySidebarProps> = ({
  sessions,
  currentSessionId,
  onSelectSession,
  onNewChat,
  isOpen,
  onClose,
  drawerWidth = 270
}) => {
  const theme = useTheme();
  const { t } = useI18n();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ p: 2, display: 'flex', gap: 1 }}>
        <Button fullWidth variant="contained" startIcon={<AddIcon />} onClick={onNewChat}>
          {t.chat.newChat}
        </Button>
        <IconButton onClick={onClose} aria-label={t.chat.closeHistory}>
          <CloseIcon />
        </IconButton>
      </Box>

      <Typography component="h2" variant="body2" color="text.secondary" sx={{ px: 2, pt: 1, fontWeight: 700 }}>
        {t.chat.recent}
      </Typography>

      <List sx={{ flexGrow: 1, minHeight: 0, overflowY: 'auto', px: 1 }}>
        {sessions.map((session) => (
          <ListItem key={session.id} disablePadding>
            <ListItemButton
              selected={session.id === currentSessionId}
              onClick={() => onSelectSession(session.id)}
              sx={{ borderRadius: 1, px: 1 }}
            >
              <ListItemText primary={session.title} primaryTypographyProps={{ noWrap: true, fontSize: '1.0625rem' }} />
            </ListItemButton>
          </ListItem>
        ))}
        {sessions.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>{t.chat.noHistory}</Typography>
        )}
      </List>
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer open={isOpen} onClose={onClose} PaperProps={{ sx: { width: drawerWidth, maxWidth: '85vw' } }}>
        {drawerContent}
      </Drawer>
    );
  }

  return (
    <Box
      component="aside"
      sx={{ width: isOpen ? drawerWidth : 0, flexShrink: 0, overflow: 'hidden', transition: 'width 0.25s', bgcolor: 'background.paper' }}
    >
      {/* Not rendered while closed, so its buttons can't take keyboard focus. */}
      {isOpen && <Box sx={{ width: drawerWidth, height: '100%' }}>{drawerContent}</Box>}
    </Box>
  );
};

export default ChatHistorySidebar;
