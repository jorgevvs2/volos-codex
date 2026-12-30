import React from 'react';
import { Box } from '@mui/material';
import { RpgSystem } from '../../Services/api';
import { displayFont } from '../../theme';

const clothColors: Record<number, string> = {
  [RpgSystem.DnD2024]: '#8F1E3F',
  [RpgSystem.DnD5]: '#20504D',
  [RpgSystem.Daggerheart]: '#2F4F9E',
  [RpgSystem.ReinosDeFerro]: '#74480F',
};

interface CampaignCoverProps {
  name: string;
  system: RpgSystem;
  imageUrl?: string;
}

/** The campaign's image or, without one, a cloth cover with its initial, colored by RPG system. */
const CampaignCover: React.FC<CampaignCoverProps> = ({ name, system, imageUrl }) => (
  <Box
    aria-hidden="true"
    sx={{ aspectRatio: '4 / 3', overflow: 'hidden', borderRadius: 1, bgcolor: clothColors[system] ?? 'codex.cover' }}
  >
    {imageUrl ? (
      <Box component="img" src={imageUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    ) : (
      <Box
        sx={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: displayFont,
          fontSize: '13rem',
          lineHeight: 1,
          color: 'codex.brass',
        }}
      >
        {name.trim().charAt(0).toUpperCase()}
      </Box>
    )}
  </Box>
);

export default CampaignCover;
