export type Language = 'vi' | 'en'

export interface I18nContextType {
  language: Language
  locale: string
  setLanguage: (lang: Language) => void
  t: (key: string, params?: Record<string, string | number>) => string
}
