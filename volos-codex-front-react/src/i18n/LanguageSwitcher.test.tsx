import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider, useI18n } from './LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import { reloadPage } from './reloadPage';

jest.mock('./reloadPage', () => ({ reloadPage: jest.fn() }));

const Sample = () => {
  const { t } = useI18n();
  return <p>{t.header.campaigns}</p>;
};

const renderSwitcher = () =>
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <Sample />
    </LanguageProvider>
  );

beforeEach(() => localStorage.clear());

test('starts in Portuguese', () => {
  renderSwitcher();
  expect(screen.getByText('Campanhas')).toBeTruthy();
  expect(document.documentElement.lang).toBe('pt-BR');
});

test('saves the choice and reloads the page in the new language', () => {
  const { unmount } = renderSwitcher();
  fireEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(localStorage.getItem('language')).toBe('en');
  expect(reloadPage).toHaveBeenCalledTimes(1);

  unmount(); // what the reload does
  renderSwitcher();
  expect(screen.getByText('Campaigns')).toBeTruthy();
  expect(document.documentElement.lang).toBe('en');
});

test('does not reload when the current language is picked again', () => {
  renderSwitcher();
  fireEvent.click(screen.getByRole('button', { name: 'Português' }));
  expect(reloadPage).not.toHaveBeenCalled();
});
