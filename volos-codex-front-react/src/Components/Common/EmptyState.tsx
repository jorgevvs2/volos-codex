import React from 'react';
import { Box, Typography } from '@mui/material';

interface EmptyStateProps {
  title: string;
  children?: React.ReactNode;
}

/** What a page shows when there is nothing to list yet, with the next step as children. */
const EmptyState: React.FC<EmptyStateProps> = ({ title, children }) => (
  <Box sx={{ py: { xs: 5, md: 8 }, borderTop: '1px solid', borderColor: 'divider' }}>
    <Typography variant="h4" component="p" sx={{ mb: 2, maxWidth: '24ch' }}>{title}</Typography>
    {children}
  </Box>
);

export default EmptyState;
