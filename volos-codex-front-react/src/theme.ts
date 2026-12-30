import { alpha, createTheme, PaletteMode } from '@mui/material';

// Colors of the "annotated guide": a cloth cover, its pages, and notes written in the margin.
interface CodexPalette {
  cover: string;
  onCover: string;
  onCoverMuted: string;
  brass: string;
  note: string; // the reader's own questions
}

declare module '@mui/material/styles' {
  interface Palette {
    codex: CodexPalette;
  }
  interface PaletteOptions {
    codex?: CodexPalette;
  }
}

export const displayFont = '"Grenze Gotisch", "Alegreya Sans", serif';
const bodyFont = '"Alegreya Sans", "Segoe UI", sans-serif';

const CARMINE = '#A82349';
const CARMINE_DARK = '#861A39';
const BRASS = '#E0A93B';

export const getTheme = (mode: PaletteMode) => {
  const light = mode === 'light';
  const heading = { fontFamily: displayFont, fontWeight: 500, lineHeight: 1.05 };

  return createTheme({
    palette: {
      mode,
      // In dark mode the primary color is used for text, so filled buttons set their own background below.
      primary: light
        ? { main: CARMINE, dark: CARMINE_DARK, light: '#C44A6C', contrastText: '#FFFFFF' }
        : { main: '#F497AC', dark: '#E57490', light: '#F9BBC9', contrastText: '#2B0A14' },
      secondary: { main: BRASS, dark: '#B9831F', light: '#ECC674', contrastText: '#1B2426' },
      error: { main: light ? '#A3301C' : '#F5A08D' },
      background: light
        ? { default: '#E6EAE3', paper: '#F7F9F5' }
        : { default: '#122E2C', paper: '#1A3B39' },
      text: light
        ? { primary: '#1B2426', secondary: '#4C5A59' }
        : { primary: '#E6EAE3', secondary: '#AFC4BD' },
      divider: light ? '#B9C4BA' : '#3A5B56',
      codex: {
        cover: light ? '#173A38' : '#0C2221',
        onCover: '#E6EAE3',
        onCoverMuted: '#B5CBC4',
        brass: BRASS,
        note: light ? '#2F4F9E' : '#9DB8F5',
      },
    },
    typography: {
      fontFamily: bodyFont,
      fontSize: 15,
      h1: { ...heading, lineHeight: 0.9 },
      h2: { ...heading, fontSize: '3rem' },
      h3: { ...heading, fontSize: '2.75rem' },
      h4: { ...heading, fontSize: '2.125rem' },
      h5: { ...heading, fontSize: '1.75rem' },
      h6: { fontWeight: 700, fontSize: '1.1875rem', lineHeight: 1.3 },
      subtitle1: { fontWeight: 700, fontSize: '1.125rem' },
      body1: { fontSize: '1.125rem', lineHeight: 1.55 },
      body2: { fontSize: '1rem', lineHeight: 1.5 },
      caption: { fontSize: '0.9375rem' },
      button: { fontWeight: 700, fontSize: '1.0625rem', textTransform: 'none', letterSpacing: 0 },
    },
    shape: { borderRadius: 4 },
    components: {
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          body: { scrollbarColor: `${theme.palette.divider} transparent`, fontVariantNumeric: 'lining-nums' },
          // Native selects draw their list with the browser's own colors unless told otherwise.
          option: { backgroundColor: theme.palette.background.paper, color: theme.palette.text.primary },
          ':focus-visible': { outline: `3px solid ${theme.palette.codex.note}`, outlineOffset: 2 },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
          },
        }),
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { padding: '7px 18px' },
          containedPrimary: {
            backgroundColor: CARMINE,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: CARMINE_DARK },
          },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({ borderTop: `6px solid ${theme.palette.codex.brass}` }),
        },
      },
      MuiDialogTitle: {
        styleOverrides: { root: { fontFamily: displayFont, fontWeight: 500, fontSize: '2rem', lineHeight: 1.1, paddingTop: 24 } },
      },
      MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px 20px' } } },
      MuiInputBase: {
        styleOverrides: {
          input: ({ theme }) => ({ '&::placeholder': { color: theme.palette.text.secondary, opacity: 1 } }),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({ backgroundColor: theme.palette.background.default }),
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme }) => ({ fontSize: '1.0625rem', borderColor: theme.palette.divider }),
          head: ({ theme }) => ({
            fontWeight: 700,
            color: theme.palette.text.secondary,
            backgroundColor: theme.palette.background.default,
          }),
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: alpha(theme.palette.codex.note, 0.16) },
          }),
        },
      },
    },
  });
};
