import { useState } from 'react'
import { Button } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { ThemeMode, usePageMeta, useTheme } from '../hooks'
import { Language, useT } from '../i18n'
import {
  getStoredShortcuts,
  normalizeKeyCombo,
  saveShortcuts,
  validateShortcuts,
} from '../utils/shortcuts'
import { safeGet, safeSet } from '../utils/storage'

export function SettingsPage() {
  const { t, language, setLanguage } = useT()

  usePageMeta({
    title: t('settings.title'),
    description: t('settings.subtitle'),
  })

  const { theme, resolvedTheme, setTheme } = useTheme()
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(theme)
  const [selectedLang, setSelectedLang] = useState<Language>(language)

  const [defaultLang, setDefaultLang] = useState<'Python 3' | 'C++17' | 'JavaScript'>(() => {
    return safeGet<'Python 3' | 'C++17' | 'JavaScript'>('default_lang', 'Python 3')
  })

  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = safeGet<number>('font_size', 14)
    return saved >= 12 && saved <= 22 ? saved : 14
  })

  // Cấu hình phím tắt Run / Submit
  const initialShortcuts = getStoredShortcuts()
  const [runShortcut, setRunShortcut] = useState(initialShortcuts.run)
  const [submitShortcut, setSubmitShortcut] = useState(initialShortcuts.submit)
  const [shortcutError, setShortcutError] = useState<string | null>(null)

  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    // 1. Kiểm tra phím tắt trùng lặp
    const validation = validateShortcuts({ run: runShortcut, submit: submitShortcut })
    if (!validation.valid) {
      setShortcutError(validation.error || t('settings.shortcutInvalid'))
      return
    }
    setShortcutError(null)

    // 2. Lưu phím tắt đã chuẩn hóa
    saveShortcuts({
      run: normalizeKeyCombo(runShortcut),
      submit: normalizeKeyCombo(submitShortcut),
    })

    // 3. Lưu cài đặt hệ thống
    safeSet('default_lang', defaultLang)
    safeSet('font_size', fontSize)
    setTheme(selectedTheme)
    setLanguage(selectedLang)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <>
      <Header />
      <main className="page judge-page settings">
        <h1 className="eyebrow" style={{ display: 'block', marginBottom: '1.25rem' }}>
          {t('settings.eyebrow')}
        </h1>
        <section className="surface">
          <h2>{t('settings.compilerSection')}</h2>

          <label>
            {t('settings.defaultLang')}
            <select
              value={defaultLang}
              onChange={(e) =>
                setDefaultLang(e.target.value as 'Python 3' | 'C++17' | 'JavaScript')
              }
            >
              <option value="Python 3">Python 3</option>
              <option value="C++17">C++17</option>
              <option value="JavaScript">JavaScript</option>
            </select>
          </label>

          <label>
            {t('settings.fontSize')}: <strong>{fontSize}px</strong>
            <input
              type="range"
              min="12"
              max="22"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </label>

          <label>
            {t('settings.theme')}
            <select
              value={selectedTheme}
              onChange={(e) => setSelectedTheme(e.target.value as ThemeMode)}
            >
              <option value="system">
                {t('settings.themeSystem')} (
                {resolvedTheme === 'dark'
                  ? t('settings.themeResolvedDark')
                  : t('settings.themeResolvedLight')}
                )
              </option>
              <option value="light">{t('settings.themeLight')}</option>
              <option value="dark">{t('settings.themeDark')}</option>
            </select>
          </label>

          <label>
            {t('settings.language')}
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value as Language)}
            >
              <option value="vi">{t('settings.languageVi')}</option>
              <option value="en">{t('settings.languageEn')}</option>
            </select>
          </label>

          <h2 style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
            {t('settings.shortcutsSection')}
          </h2>
          <label>
            {t('settings.shortcutRun')}
            <input
              type="text"
              value={runShortcut}
              onChange={(e) => {
                setRunShortcut(e.target.value)
                setShortcutError(null)
              }}
              placeholder={t('settings.shortcutRunPlaceholder')}
            />
          </label>

          <label>
            {t('settings.shortcutSubmit')}
            <input
              type="text"
              value={submitShortcut}
              onChange={(e) => {
                setSubmitShortcut(e.target.value)
                setShortcutError(null)
              }}
              placeholder={t('settings.shortcutSubmitPlaceholder')}
            />
          </label>

          {shortcutError && (
            <div className="input-error-msg" role="alert" style={{ marginBottom: '1rem' }}>
              <span aria-hidden="true">⚠</span> {shortcutError}
            </div>
          )}

          <div className="settings-actions">
            <Button variant="primary" onClick={handleSave}>
              {t('settings.save')}
            </Button>
            {saved && <span className="saved">{t('settings.saved')}</span>}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
