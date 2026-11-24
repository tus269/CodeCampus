import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { safeGet, safeSet } from '../utils/storage'
import { getCurrentLanguage } from './localize'
import { I18nContextType, Language } from './types'
import { vi } from './vi'

const LANGUAGE_KEY = 'codecampus:language'

// Default Vietnamese pack is bundled for instant first paint; English pack is lazy-loaded on demand.
const dictionaries: Partial<Record<Language, Record<string, string>>> = {
  vi,
}

let enLoadPromise: Promise<Record<string, string>> | null = null

export async function ensureLanguageLoaded(lang: Language): Promise<Record<string, string>> {
  if (dictionaries[lang]) {
    return dictionaries[lang]!
  }
  if (lang === 'en') {
    if (!enLoadPromise) {
      enLoadPromise = import('./en').then((mod) => {
        dictionaries.en = mod.en
        return mod.en
      })
    }
    return enLoadPromise
  }
  return vi
}

/**
 * Dịch nhanh chuỗi theo ngôn ngữ hiện tại cho các module nằm ngoài cây React (router, client, class component)
 */
export function translateInstant(
  key: string,
  params?: Record<string, string | number>,
  lang?: Language
): string {
  const activeLang = lang ?? getCurrentLanguage()
  const dict = dictionaries[activeLang] || vi
  let text = dict[key] || vi[key] || key

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
    }
  }
  return text
}

const LanguageContext = createContext<I18nContextType | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = safeGet<string>(LANGUAGE_KEY, 'vi')
    return saved === 'en' ? 'en' : 'vi'
  })
  const [dictVersion, setDictVersion] = useState(0)

  // Lazy-load gói ngôn ngữ tiếng Anh khi được chọn và đặt <html lang> động
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', language)
    }
    if (language === 'en' && !dictionaries.en) {
      let active = true
      ensureLanguageLoaded('en').then(() => {
        if (active) setDictVersion((v) => v + 1)
      })
      return () => {
        active = false
      }
    }
  }, [language])

  // Lắng nghe sự kiện đồng bộ giữa các tab
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LANGUAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue)
          if (parsed === 'vi' || parsed === 'en') {
            setLanguageState(parsed)
          }
        } catch {
          if (e.newValue === 'vi' || e.newValue === 'en') {
            setLanguageState(e.newValue)
          }
        }
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const setLanguage = useCallback((newLang: Language) => {
    setLanguageState(newLang)
    safeSet(LANGUAGE_KEY, newLang)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', newLang)
    }
    if (newLang === 'en' && !dictionaries.en) {
      ensureLanguageLoaded('en').then(() => setDictVersion((v) => v + 1))
    }
  }, [])

  const locale = language === 'vi' ? 'vi-VN' : 'en-US'

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      void dictVersion
      return translateInstant(key, params, language)
    },
    [language, dictVersion]
  )

  const value = useMemo(
    () => ({
      language,
      locale,
      setLanguage,
      t,
    }),
    [language, locale, setLanguage, t]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

/**
 * Hook truy xuất ngôn ngữ và hàm dịch chuỗi
 */
export function useLanguage(): I18nContextType {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    const fallbackLang = getCurrentLanguage()
    return {
      language: fallbackLang,
      locale: fallbackLang === 'vi' ? 'vi-VN' : 'en-US',
      setLanguage: () => {},
      t: (key: string, params?: Record<string, string | number>) =>
        translateInstant(key, params, fallbackLang),
    }
  }
  return ctx
}

/**
 * Hook ngắn gọn useT() đọc ngôn ngữ từ một nguồn duy nhất
 */
export function useT() {
  const { t, language, locale, setLanguage } = useLanguage()
  return { t, language, locale, setLanguage }
}
