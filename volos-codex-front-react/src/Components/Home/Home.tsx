import React, { useState } from 'react';
import { Box, Button, InputBase, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n/LanguageContext';

const pageWidth = { width: '100%', maxWidth: 1200, mx: 'auto', px: { xs: 2, sm: 4, lg: 6 } };

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [question, setQuestion] = useState('');

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const text = question.trim();
    navigate('/chat', text ? { state: { question: text } } : undefined);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Box sx={{ bgcolor: 'codex.cover', color: 'codex.onCover', flexGrow: 1, display: 'flex', alignItems: 'center' }}>
        <Box sx={{ ...pageWidth, py: { xs: 6, md: 8 } }}>
          <Typography
            variant="h1"
            sx={{ color: 'codex.brass', fontSize: 'clamp(4.25rem, 12.5vw, 10.5rem)', lineHeight: 0.82, textWrap: 'balance' }}
          >
            {t.home.headline}
          </Typography>
          <Typography sx={{ fontSize: { xs: '1.1875rem', md: '1.375rem' }, mt: { xs: 3, md: 4 }, mb: 3 }}>
            {t.home.lead}
          </Typography>

          <Box
            component="form"
            onSubmit={handleAsk}
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              gap: 1,
              maxWidth: 720,
              p: 1,
              borderRadius: 1,
              bgcolor: 'background.paper',
              '&:focus-within': { boxShadow: (theme) => `0 0 0 3px ${theme.palette.codex.brass}` },
            }}
          >
            <InputBase
              sx={{ flex: 1, px: 1.5, minHeight: 44, fontSize: '1.1875rem', color: 'text.primary', '& input:focus-visible': { outline: 'none' } }}
              placeholder={t.chat.placeholder}
              inputProps={{ 'aria-label': t.chat.placeholder }}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              autoComplete="off"
            />
            <Button type="submit" variant="contained" size="large">{t.home.ask}</Button>
          </Box>
        </Box>
      </Box>

      <Box
        sx={{
          ...pageWidth,
          py: { xs: 4, md: 5 },
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.3fr) auto' },
          gap: { xs: 2, md: 5 },
          alignItems: 'center',
        }}
      >
        <Typography variant="h3" component="h2">{t.home.campaignsTitle}</Typography>
        <Box>
          <Typography>{t.home.campaignsText}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t.home.campaignsSystems}</Typography>
        </Box>
        <Button component={Link} to="/logs" variant="outlined" size="large" sx={{ justifySelf: 'start' }}>
          {t.home.openCampaigns}
        </Button>
      </Box>

      <Box component="footer" sx={{ ...pageWidth, pb: 2 }}>
        <Typography variant="body2" color="text.secondary">{t.home.forgedBy}</Typography>
      </Box>
    </Box>
  );
};

export default Home;
