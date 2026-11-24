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

  const previewSnippet =
    defaultLang === 'Python 3'
      ? `def solve(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i`
      : defaultLang === 'C++17'
        ? `vector<int> solve(vector<int>& nums, int target) {\n  unordered_map<int, int> seen;\n  for (int i = 0; i < (int)nums.size(); ++i) {\n    if (seen.count(target - nums[i])) return {seen[target - nums[i]], i};\n    seen[nums[i]] = i;\n  }\n  return {};\n}`
        : `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`

  return (
    <>
      <Header />
      <main id="main-content" className="page judge-page settings">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('settings.eyebrow')}</span>
            <h1>{t('settings.title')}</h1>
            <p>{t('settings.subtitle')}</p>
          </div>
          <div className="settings-actions">
            {saved && (
              <span className="saved" role="status" aria-live="polite">
                {t('settings.saved')}
              </span>
            )}
            <Button variant="primary" onClick={handleSave}>
              {t('settings.save')}
            </Button>
          </div>
        </div>

        <div className="settings-grid">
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
          </section>

          <div className="settings-side-stack">
            <section className="surface">
              <h2>{t('settings.shortcutsSection')}</h2>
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
                <div className="input-error-msg" role="alert">
                  <span aria-hidden="true">⚠</span> {shortcutError}
                </div>
              )}
            </section>

            <section className="surface settings-preview-card">
              <div className="settings-preview-head">
                <h2>{language === 'vi' ? 'Xem trước Trình soạn thảo' : 'Live Editor Preview'}</h2>
                <span className="meta-pill">
                  {defaultLang} · {fontSize}px
                </span>
              </div>
              <pre
                className="settings-preview-code"
                style={{ fontSize: `${fontSize}px` }}
              >
                <code>{previewSnippet}</code>
              </pre>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
