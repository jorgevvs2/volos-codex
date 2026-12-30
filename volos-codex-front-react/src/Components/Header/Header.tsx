import React from 'react';
import { AppBar, Box, IconButton, Avatar, Menu, MenuItem, Tooltip, useTheme, useMediaQuery } from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { Link } from 'react-router-dom';
import GoogleSignInButton from './GoogleSignInButton';
import { useAuth } from '../../Contexts/AuthContext';
import { useI18n } from '../../i18n/LanguageContext';
import LanguageSwitcher from '../../i18n/LanguageSwitcher';
import { displayFont } from '../../theme';

// REPLACE WITH YOUR ACTUAL CLIENT ID
const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID_HERE";

interface HeaderProps {
  activeSection?: string;
  toggleColorMode: () => void;
  mode: 'light' | 'dark';
}

const Header: React.FC<HeaderProps> = ({ activeSection = 'chat', toggleColorMode, mode }) => {
  const { user, handleLoginSuccess, logout } = useAuth();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const theme = useTheme();
  const { lang, t } = useI18n();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const handleLogout = () => {
    setAnchorEl(null);
    logout();
  };

  const links = [
    { section: 'chat', to: '/chat', label: t.header.chat },
    { section: 'logs', to: '/logs', label: t.header.campaigns },
  ];

  return (
    <AppBar
      position="static"
      elevation={0}
      sx={{
        flexShrink: 0,
        bgcolor: 'codex.cover',
        color: 'codex.onCover',
        backgroundImage: 'none',
        borderBottom: '1px solid',
        borderColor: 'rgba(230, 234, 227, 0.18)',
        '& :focus-visible': { outlineColor: theme.palette.codex.brass },
      }}
    >
      {/* On phones the navigation drops to its own row, so it is always reachable. */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, px: { xs: 2, sm: 3 }, minHeight: 64 }}>
        <Box
          component={Link}
          to="/"
          sx={{ fontFamily: displayFont, fontSize: '1.75rem', lineHeight: 1, color: 'inherit', textDecoration: 'none', mr: 'auto', whiteSpace: 'nowrap' }}
        >
          Volo's Codex
        </Box>

        <Box
          component="nav"
          aria-label={t.header.mainNav}
          sx={{ display: 'flex', alignSelf: 'stretch', order: { xs: 1, sm: 0 }, width: { xs: '100%', sm: 'auto' } }}
        >
          {links.map(({ section, to, label }) => (
            <Box
              key={section}
              component={Link}
              to={to}
              aria-current={activeSection === section ? 'page' : undefined}
              sx={{
                flex: { xs: 1, sm: 'none' },
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 44,
                px: 2,
                fontSize: '1.125rem',
                fontWeight: 500,
                color: activeSection === section ? 'codex.onCover' : 'codex.onCoverMuted',
                textDecoration: 'none',
                borderBottom: '3px solid',
                borderColor: activeSection === section ? 'codex.brass' : 'transparent',
                '&:hover': { color: 'codex.onCover' },
              }}
            >
              {label}
            </Box>
          ))}
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
          <LanguageSwitcher />

          <IconButton onClick={toggleColorMode} color="inherit" aria-label={t.header.toggleTheme}>
            {mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
          </IconButton>

          {user ? (
            <>
              <Tooltip title={user.name}>
                <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} aria-label={t.header.account} sx={{ p: 0.25 }}>
                  <Avatar alt={user.name} src={user.picture} sx={{ width: 36, height: 36 }} />
                </IconButton>
              </Tooltip>
              <Menu
                id="menu-appbar"
                anchorEl={anchorEl}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                keepMounted
                open={Boolean(anchorEl)}
                onClose={() => setAnchorEl(null)}
              >
                <MenuItem disabled>{user.email}</MenuItem>
                <MenuItem onClick={handleLogout}>{t.header.logout}</MenuItem>
              </Menu>
            </>
          ) : (
            <GoogleSignInButton
              clientId={GOOGLE_CLIENT_ID}
              lang={lang}
              onSuccess={handleLoginSuccess}
              onError={() => console.log('Login Failed')}
              type={isMobile ? 'icon' : 'standard'}
              theme={mode === 'dark' ? 'filled_black' : 'outline'}
            />
          )}
        </Box>
      </Box>
    </AppBar>
  );
};

export default Header;
