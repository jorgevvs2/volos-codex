import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Box } from '@mui/material';
import { displayFont } from '../../theme';
import { separateSections } from './separateSections';

interface BotResponseProps {
  text: string;
}

const components: Components = {
  // Wide tables scroll on their own instead of widening the page.
  table: ({ children }) => (
    <Box sx={{ overflowX: 'auto', my: 2 }}>
      <table>{children}</table>
    </Box>
  ),
};

const BotResponse: React.FC<BotResponseProps> = ({ text }) => (
  <Box
    sx={{
      fontSize: '1.1875rem',
      lineHeight: 1.6,
      overflowWrap: 'break-word',
      '& > *:first-of-type': { mt: 0 },
      '& > *:last-child': { mb: 0 },
      '& p': { my: 1.5 },
      '& h1, & h2, & h3, & h4': { fontFamily: displayFont, fontWeight: 500, lineHeight: 1.1, mt: 3.5, mb: 1 },
      '& h1, & h2': { fontSize: '2.125rem' },
      '& h3': { fontSize: '1.75rem' },
      '& h4': { fontSize: '1.5rem' },
      '& strong': { fontWeight: 700, color: 'primary.main' },
      '& h1 strong, & h2 strong, & h3 strong, & h4 strong': { font: 'inherit', color: 'inherit' },
      '& ul, & ol': { pl: 3, my: 1.5 },
      '& li': { mb: 0.75, pl: 0.5 },
      '& li::marker': { color: 'primary.main', fontWeight: 700 },
      '& li p': { my: 0.5 },
      '& a': { color: 'codex.note' },
      '& blockquote': { m: 0, my: 2, p: 2, bgcolor: 'background.paper' },
      '& hr': { border: 0, borderTop: '1px solid', borderColor: 'divider', my: 3 },
      '& code': { fontSize: '0.9em', bgcolor: 'background.paper', px: 0.5, borderRadius: 0.5 },
      '& pre': { overflowX: 'auto', bgcolor: 'background.paper', p: 2 },
      '& table': { borderCollapse: 'collapse', width: '100%', fontSize: '1.0625rem' },
      '& th': { textAlign: 'left', bgcolor: 'codex.cover', color: 'codex.onCover', px: 1.5, py: 1 },
      '& td': { borderBottom: '1px solid', borderColor: 'divider', px: 1.5, py: 1, verticalAlign: 'top' },
    }}
  >
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {separateSections(text)}
    </ReactMarkdown>
  </Box>
);

export default BotResponse;
