import { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getTranslations } from '../lib/translations.js';

const LangContext = createContext(getTranslations('en'));

export function LangProvider({ children }) {
  const { user } = useAuth();
  const lang = user?.settings?.language || 'en';
  const t = useMemo(() => getTranslations(lang), [lang]);
  return <LangContext.Provider value={t}>{children}</LangContext.Provider>;
}

/** Returns the translation lookup object: const t = useLang(); then t.nav_dashboard */
export function useLang() {
  return useContext(LangContext);
}
