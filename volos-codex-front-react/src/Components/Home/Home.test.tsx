import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { getTheme } from '../../theme';
import Home from './Home';

const mockNavigate = jest.fn();
// Virtual: the Jest version in react-scripts can't resolve react-router 7's package exports.
jest.mock(
  'react-router-dom',
  () => ({ useNavigate: () => mockNavigate, Link: ({ to, children }: any) => <a href={to}>{children}</a> }),
  { virtual: true }
);

const renderHome = () =>
  render(
    <ThemeProvider theme={getTheme('light')}>
      <LanguageProvider>
        <Home />
      </LanguageProvider>
    </ThemeProvider>
  );

beforeEach(() => {
  localStorage.clear();
  mockNavigate.mockClear();
});

test('takes the typed question to the chat', () => {
  renderHome();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Como funciona agarrar?  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Perguntar' }));
  expect(mockNavigate).toHaveBeenCalledWith('/chat', { state: { question: 'Como funciona agarrar?' } });
});

test('opens an empty chat when nothing was typed', () => {
  renderHome();
  fireEvent.click(screen.getByRole('button', { name: 'Perguntar' }));
  expect(mockNavigate).toHaveBeenCalledWith('/chat', undefined);
});
