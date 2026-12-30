import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Lang, Translations, translations } from './translations';
import { reloadPage } from './reloadPage';

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Read once: changing language reloads the page (see setLang below).
  const [lang] = useState<Lang>(() => (localStorage.getItem('language') === 'en' ? 'en' : 'pt'));

  useEffect(() => {
    localStorage.setItem('language', lang);
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.querySelector('meta[name="description"]')?.setAttribute('content', translations[lang].meta.description);
  }, [lang]);

  const value = useMemo(() => {
    // Google's sign-in script takes its language when it loads, so a new language needs a new page.
    const setLang = (next: Lang) => {
      if (next === lang) return;
      localStorage.setItem('language', next);
      reloadPage();
    };
    return { lang, setLang, t: translations[lang] };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useI18n = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useI18n must be used within a LanguageProvider');
  }
  return context;
};
