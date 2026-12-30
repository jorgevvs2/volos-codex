import React from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import { useI18n } from './LanguageContext';
import { Lang } from './translations';

// Inline SVG: Windows does not render flag emojis (they show up as the letters "BR"/"US").
const BrazilFlag = () => (
  <svg viewBox="0 0 28 20" width="24" height="17" aria-hidden="true">
    <rect width="28" height="20" fill="#009c3b" />
    <path d="M14 2 26 10 14 18 2 10Z" fill="#ffdf00" />
    <circle cx="14" cy="10" r="4.5" fill="#002776" />
    <path d="M9.7 9.2c3-.6 6 .1 8.6 2" stroke="#fff" strokeWidth="1" fill="none" />
  </svg>
);

const UsFlag = () => (
  <svg viewBox="0 0 28 20" width="24" height="17" aria-hidden="true">
    <rect width="28" height="20" fill="#fff" />
    {[0, 2, 4, 6, 8, 10, 12].map((i) => (
      <rect key={i} y={(i * 20) / 13} width="28" height={20 / 13} fill="#b22234" />
    ))}
    <rect width="12" height={(7 * 20) / 13} fill="#3c3b6e" />
    {[2, 6, 10].map((x) =>
      [2, 5.4, 8.8].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" fill="#fff" />)
    )}
  </svg>
);

// Each language is labelled in its own language, so it is recognisable whatever is selected.
const options: { lang: Lang; label: string; Flag: React.FC }[] = [
  { lang: 'pt', label: 'Português', Flag: BrazilFlag },
  { lang: 'en', label: 'English', Flag: UsFlag },
];

const LanguageSwitcher: React.FC = () => {
  const { lang, setLang } = useI18n();

  return (
    <Box sx={{ display: 'flex', gap: 0.5 }}>
      {options.map(({ lang: option, label, Flag }) => (
        <Tooltip key={option} title={label}>
          <IconButton
            size="small"
            aria-label={label}
            aria-pressed={lang === option}
            onClick={() => setLang(option)}
            sx={{
              borderRadius: 1,
              p: 0.5,
              border: '2px solid',
              borderColor: lang === option ? 'secondary.main' : 'transparent',
              opacity: lang === option ? 1 : 0.5,
              '& svg': { display: 'block' },
            }}
          >
            <Flag />
          </IconButton>
        </Tooltip>
      ))}
    </Box>
  );
};

export default LanguageSwitcher;
