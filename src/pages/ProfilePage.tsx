import { FormEvent, useEffect, useState } from 'react'
import { Badge, Button } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { problems } from '../data'
import { useAuth, usePageMeta } from '../hooks'
import { localize, useT } from '../i18n'
import { getSolvedSlugs, go } from '../utils/router'

export function ProfilePage() {
  const { t, language } = useT()
  const { user, updateProfile, changePassword, exportAccountData, deleteAccount, logout, logoutAll } =
    useAuth()

  usePageMeta({
    title: t('profile.title', { name: user?.displayName || t('nav.profile') }),
    description: t('profile.metaDesc'),
  })

  const [activeTab, setActiveTab] = useState<'overview' | 'account'>('overview')
  const [solvedSlugs, setSolvedSlugs] = useState<string[]>(() => getSolvedSlugs())
  const [displayName, setDisplayName] = useState(user?.displayName || '')
  const [profileMsg, setProfileMsg] = useState<string | null>(null)
  const [profileErr, setProfileErr] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwMsg, setPwMsg] = useState<string | null>(null)
  const [pwErr, setPwErr] = useState<string | null>(null)
  const [savingPw, setSavingPw] = useState(false)

  const [exportMsg, setExportMsg] = useState<string | null>(null)
  const [exportErr, setExportErr] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const [deletePassword, setDeletePassword] = useState('')
  const [deleteErr, setDeleteErr] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setDisplayName(user?.displayName || '')
  }, [user?.displayName])

  useEffect(() => {
    const onProgress = () => setSolvedSlugs(getSolvedSlugs())
    window.addEventListener('codecampus:progress', onProgress)
    return () => window.removeEventListener('codecampus:progress', onProgress)
  }, [])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setProfileMsg(null)
    setProfileErr(null)
    setSavingProfile(true)
    const res = await updateProfile(displayName)
    setSavingProfile(false)
    if (!res.ok) {
      setProfileErr(res.error || 'Error')
    } else {
      setProfileMsg(t('profile.profileUpdated'))
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    setPwErr(null)
    setSavingPw(true)
    const res = await changePassword(currentPassword, newPassword)
    setSavingPw(false)
    if (!res.ok) {
      setPwErr(res.error || 'Error')
    } else {
      setCurrentPassword('')
      setNewPassword('')
      setPwMsg(t('profile.passwordChanged'))
    }
  }

  const handleLogout = async () => {
    await logout()
    go('/login')
  }

  const handleLogoutAll = async () => {
    await logoutAll()
    go('/login')
  }

  const handleExportData = async () => {
    setExportMsg(null)
    setExportErr(null)
    setExporting(true)
    const res = await exportAccountData()
    setExporting(false)
    if (!res.ok || !res.data) {
      setExportErr(res.error || 'Error')
      return
    }
    try {
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `codecampus-export-${user?.username || 'account'}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setExportMsg(t('profile.exportSuccess'))
    } catch {
      setExportErr(t('profile.exportError'))
    }
  }

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault()
    setDeleteErr(null)
    setDeleting(true)
    const res = await deleteAccount(deletePassword)
    setDeleting(false)
    if (!res.ok) {
      setDeleteErr(res.error || 'Error')
      return
    }
    go('/login')
  }

  if (!user) {
    return (
      <>
        <Header />
        <main className="page judge-page">
          <section className="surface" style={{ maxWidth: '34rem', margin: '2rem auto', textAlign: 'center', padding: '2rem' }}>
            <span className="eyebrow">{t('nav.profile')}</span>
            <h1 className="academic-heading" style={{ marginTop: '0.5rem' }}>
              {t('profile.guestTitle')}
            </h1>
            <p style={{ margin: '0.75rem 0 1.5rem', color: 'var(--text-muted)' }}>
              {t('profile.guestSubtitle')}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => go('/login')}>
                {t('auth.loginBtn')}
              </Button>
              <Button variant="secondary" onClick={() => go('/register')}>
                {t('auth.registerBtn')}
              </Button>
            </div>
          </section>
        </main>
        <Footer />
      </>
    )
  }

  const effectiveSolved = Array.from(new Set([...(user.solvedSlugs || []), ...solvedSlugs]))
  const totalXp = user.xp ?? effectiveSolved.length * 40
  const level = user.level ?? Math.max(1, 1 + Math.floor(totalXp / 150))

  const easyTotal = problems.filter((p) => p.difficulty === 'Easy').length
  const medTotal = problems.filter((p) => p.difficulty === 'Medium').length
  const hardTotal = problems.filter((p) => p.difficulty === 'Hard').length

  const easySolved = problems.filter(
    (p) => p.difficulty === 'Easy' && effectiveSolved.includes(p.slug)
  ).length
  const medSolved = problems.filter(
    (p) => p.difficulty === 'Medium' && effectiveSolved.includes(p.slug)
  ).length
  const hardSolved = problems.filter(
    (p) => p.difficulty === 'Hard' && effectiveSolved.includes(p.slug)
  ).length

  const recentProblems = [
    ...problems.filter((p) => effectiveSolved.includes(p.slug)),
    ...problems.filter((p) => !effectiveSolved.includes(p.slug)),
  ].slice(0, 5)

  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="profile-head">
          <span className="big-avatar">{user.avatarInitials}</span>
          <div>
            <span className="eyebrow">
              {t('profile.eyebrow', { rank: Math.max(1, 14 - effectiveSolved.length) })}
            </span>
            <h1>{user.displayName}</h1>
            <p style={{ color: 'var(--text-muted)' }}>
              @{user.username} · {user.email}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => go('/settings')}>
              {t('profile.editSettings')}
            </Button>
            <Button variant="ghost" onClick={handleLogout}>
              {t('profile.logoutBtn')}
            </Button>
          </div>
        </div>

        <div
          className="segmented"
          role="tablist"
          aria-label={language === 'vi' ? 'Mục hồ sơ cá nhân' : 'Profile sections'}
          style={{ marginBottom: '1.25rem' }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            className={activeTab === 'overview' ? 'active' : ''}
            onClick={() => setActiveTab('overview')}
          >
            {language === 'vi' ? 'Tổng quan' : 'Overview'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'account'}
            className={activeTab === 'account' ? 'active' : ''}
            onClick={() => setActiveTab('account')}
          >
            {language === 'vi' ? 'Tài khoản & Bảo mật' : 'Account & Security'}
          </button>
        </div>

        {activeTab === 'overview' ? (
          <>
            <div className="stats">
              {[
                [String(effectiveSolved.length), t('profile.statSolved')],
                [totalXp.toLocaleString(), t('profile.statTotalXp')],
                [t('profile.statStreakValue'), t('profile.statStreakLabel')],
                [t('profile.statLevelValue', { level }), t('profile.statLevelLabel')],
              ].map((x) => (
                <div key={x[1]}>
                  <b>{x[0]}</b>
                  <span>{x[1]}</span>
                </div>
              ))}
            </div>

            <section className="profile-grid">
              <div className="surface">
                <h2>{t('profile.masteryTitle')}</h2>
                <div className="difficulty-bars">
                  <p>
                    <span>{t('oj.easy')}</span>
                    <i>
                      <b style={{ width: `${Math.round((easySolved / Math.max(easyTotal, 1)) * 100)}%` }} />
                    </i>
                    <strong>
                      {easySolved}/{easyTotal}
                    </strong>
                  </p>
                  <p>
                    <span>{t('oj.medium')}</span>
                    <i>
                      <b style={{ width: `${Math.round((medSolved / Math.max(medTotal, 1)) * 100)}%` }} />
                    </i>
                    <strong>
                      {medSolved}/{medTotal}
                    </strong>
                  </p>
                  <p>
                    <span>{t('oj.hard')}</span>
                    <i>
                      <b style={{ width: `${Math.round((hardSolved / Math.max(hardTotal, 1)) * 100)}%` }} />
                    </i>
                    <strong>
                      {hardSolved}/{hardTotal}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="surface">
                <h2>{t('profile.recentActivityTitle')}</h2>
                {recentProblems.map((p) => {
                  const isSolved = effectiveSolved.includes(p.slug)
                  return (
                    <button key={p.id} type="button" onClick={() => go(`/problems/${p.slug}`)}>
                      <span className={isSolved ? 'status solved' : 'status'}>
                        {isSolved ? '✓' : '▶'}
                      </span>
                      <b>{localize(p.title, language)}</b>
                      <Badge difficulty={p.difficulty} />
                    </button>
                  )
                })}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Account Management & Security */}
            <section className="profile-grid">
              <form className="surface" onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '0.75rem' }}>
                <h2>{t('profile.accountTitle')}</h2>
                <div className="auth-field-group">
                  <label htmlFor="profile-display-name">{t('profile.displayNameLabel')}</label>
                  <input
                    id="profile-display-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={savingProfile}
                    required
                  />
                </div>
                {profileErr && (
                  <div className="input-error-msg" role="alert">
                    {profileErr}
                  </div>
                )}
                {profileMsg && (
                  <div className="auth-alert-success" role="status" aria-live="polite">
                    {profileMsg}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Button type="submit" variant="primary" disabled={savingProfile}>
                    {t('profile.saveProfileBtn')}
                  </Button>
                </div>
              </form>

              <form className="surface" onSubmit={handleChangePassword} style={{ display: 'grid', gap: '0.75rem' }}>
                <h2>{t('profile.securityTitle')}</h2>
                <div className="auth-field-group">
                  <label htmlFor="profile-current-pw">{t('profile.currentPasswordLabel')}</label>
                  <input
                    id="profile-current-pw"
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={savingPw}
                    required
                  />
                </div>
                <div className="auth-field-group">
                  <label htmlFor="profile-new-pw">{t('profile.newPasswordLabel')}</label>
                  <input
                    id="profile-new-pw"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={savingPw}
                    required
                  />
                </div>
                {pwErr && (
                  <div className="input-error-msg" role="alert">
                    {pwErr}
                  </div>
                )}
                {pwMsg && (
                  <div className="auth-alert-success" role="status" aria-live="polite">
                    {pwMsg}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Button type="submit" variant="primary" disabled={savingPw}>
                    {t('profile.changePasswordBtn')}
                  </Button>
                  <Button type="button" variant="secondary" onClick={handleLogoutAll}>
                    {t('profile.logoutAllBtn')}
                  </Button>
                </div>
              </form>
            </section>

            {/* Data Rights & Privacy (Progressive Disclosure for Danger Zone) */}
            {!user.isDemo && (
              <section className="profile-grid" style={{ marginTop: '1.25rem' }}>
                <div className="surface" style={{ display: 'grid', gap: '0.75rem' }}>
                  <h2>{t('profile.privacyTitle')}</h2>
                  <p style={{ color: 'var(--text-muted)', margin: 0 }}>{t('profile.exportDesc')}</p>
                  {exportErr && (
                    <div className="input-error-msg" role="alert">
                      {exportErr}
                    </div>
                  )}
                  {exportMsg && (
                    <div className="auth-alert-success" role="status" aria-live="polite">
                      {exportMsg}
                    </div>
                  )}
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={exporting}
                      onClick={handleExportData}
                    >
                      {t('profile.exportBtn')}
                    </Button>
                  </div>
                </div>

                <details className="surface" style={{ display: 'grid', gap: '0.75rem' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                    {t('profile.deleteTitle')}
                  </summary>
                  <form
                    onSubmit={handleDeleteAccount}
                    style={{ display: 'grid', gap: '0.75rem', marginTop: '0.75rem' }}
                  >
                    <p style={{ color: 'var(--text-muted)', margin: 0 }}>{t('profile.deleteDesc')}</p>
                    <div className="auth-field-group">
                      <label htmlFor="profile-delete-pw">{t('profile.deletePasswordLabel')}</label>
                      <input
                        id="profile-delete-pw"
                        name="deletePassword"
                        type="password"
                        autoComplete="current-password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        disabled={deleting}
                        required
                      />
                    </div>
                    {deleteErr && (
                      <div className="input-error-msg" role="alert">
                        {deleteErr}
                      </div>
                    )}
                    <div>
                      <Button type="submit" variant="ghost" disabled={deleting}>
                        {t('profile.deleteBtn')}
                      </Button>
                    </div>
                  </form>
                </details>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  )
}
