import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { translations, Language } from '../lib/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [language, setLanguageState] = useState<Language>('fr');

  const loadLanguagePreference = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('expert_profiles')
        .select('language')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (data?.language) {
        setLanguageState(data.language as Language);
      }
    } catch (error) {
      console.error('Error loading language preference:', error);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      loadLanguagePreference();
    }
  }, [user, loadLanguagePreference]);

  const setLanguage = useCallback(async (lang: Language) => {
    setLanguageState(lang);

    if (user) {
      try {
        const { data: existing } = await supabase
          .from('expert_profiles')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (existing) {
          await supabase
            .from('expert_profiles')
            .update({ language: lang })
            .eq('user_id', user.id);
        } else {
          await supabase
            .from('expert_profiles')
            .insert({ user_id: user.id, language: lang });
        }
      } catch (error) {
        console.error('Error saving language preference:', error);
      }
    }
  }, [user]);

  const t = useCallback(
    (key: string): string => {
      return translations[language][key as keyof typeof translations['fr']] || key;
    },
    [language]
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- pattern standard de hook de contexte
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
