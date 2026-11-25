import { FormEvent, useId, useRef, useState } from 'react'
import { Button, Icon, Logo } from '../components/common'
import { useAuth, usePageMeta } from '../hooks'
import { useT } from '../i18n'
import { go } from '../utils/router'

// Quy tắc kiểm tra dữ liệu nhập:
// Email đơn giản: có ký tự trước và sau @, tên miền có dấu chấm
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Mật khẩu ≥ 8 ký tự, bao gồm cả chữ và số
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/
// Username 3–20 ký tự [a-z0-9_]
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/

export function AuthPage({ register = false }: { register?: boolean }) {
  const { t, language } = useT()

  usePageMeta({
    title: register ? t('auth.registerTitle') : t('auth.loginTitle'),
    description: register ? t('auth.metaRegisterDesc') : t('auth.metaLoginDesc'),
  })

  const { login, register: registerAccount } = useAuth()

  // Form fields
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Validation & touched states
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Refs để điều hướng focus đến ô lỗi đầu tiên
  const usernameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // IDs cho aria-describedby
  const usernameErrorId = useId()
  const emailErrorId = useId()
  const passwordErrorId = useId()

  const validateField = (field: 'username' | 'email' | 'password', val: string): string => {
    if (field === 'username' && register) {
      if (!val.trim()) {
        return t('auth.errUsernameRequired')
      }
      if (!USERNAME_REGEX.test(val)) {
        return t('auth.errUsernameFormat')
      }
    }

    if (field === 'email') {
      if (!val.trim()) {
        return t('auth.errEmailRequired')
      }
      if (register && !EMAIL_REGEX.test(val)) {
        return t('auth.errEmailFormat')
      }
      if (!register && val.trim().length < 3) {
        return t('auth.errUsernameFormat')
      }
    }

    if (field === 'password') {
      if (!val) {
        return t('auth.errPasswordRequired')
      }
      if (!PASSWORD_REGEX.test(val)) {
        return t('auth.errPasswordFormat')
      }
    }

    return ''
  }

  const handleBlur = (field: 'username' | 'email' | 'password') => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const val = field === 'username' ? username : field === 'email' ? email : password
    const err = validateField(field, val)
    setErrors((prev) => ({ ...prev, [field]: err }))
  }

  const handleChange = (field: 'username' | 'email' | 'password', val: string) => {
    if (field === 'username') setUsername(val)
    if (field === 'email') setEmail(val)
    if (field === 'password') setPassword(val)

    if (generalError) setGeneralError(null)

    // Nếu ô đã touched thì validate trực tiếp khi gõ
    if (touched[field]) {
      const err = validateField(field, val)
      setErrors((prev) => ({ ...prev, [field]: err }))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setGeneralError(null)

    // Validate toàn bộ các trường
    const newErrors: Record<string, string> = {}
    if (register) {
      const userErr = validateField('username', username)
      if (userErr) newErrors.username = userErr
    }
    const emailErr = validateField('email', email)
    if (emailErr) newErrors.email = emailErr
    const passErr = validateField('password', password)
    if (passErr) newErrors.password = passErr

    setErrors(newErrors)
    setTouched({ username: true, email: true, password: true })

    // Đưa focus vào ô lỗi đầu tiên
    if (newErrors.username && usernameRef.current) {
      usernameRef.current.focus()
      return
    }
    if (newErrors.email && emailRef.current) {
      emailRef.current.focus()
      return
    }
    if (newErrors.password && passwordRef.current) {
      passwordRef.current.focus()
      return
    }

    // Bắt đầu gửi dữ liệu xác thực tới backend (tự fallback Demo nếu chạy tĩnh)
    setIsSubmitting(true)

    const result = register
      ? await registerAccount(username, email, password)
      : await login(email, password)

    if (!result.ok) {
      setIsSubmitting(false)
      setGeneralError(result.error || t('auth.errInvalidCredentials'))
      return
    }

    setSuccessMessage(register ? t('auth.registerSuccessMsg') : t('auth.loginSuccessMsg'))

    setTimeout(() => {
      go('/problems')
    }, 600)
  }

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      go('/')
    }
  }
  const backLabel = language === 'vi' ? 'Quay lại' : 'Go back'

  return (
    <main id="main-content" className="auth">
      <div className="auth-logo">
        <button
          type="button"
          className="header-settings-btn header-back-btn"
          onClick={handleBack}
          aria-label={backLabel}
          title={backLabel}
        >
          <Icon name="arrow-left" />
        </button>
        <Logo />
      </div>

      <section className="auth-card">
        <h1 className="academic-heading">
          {register ? t('auth.registerTitle') : t('auth.loginTitle')}
        </h1>
        <p>{register ? t('auth.registerSubtitle') : t('auth.loginSubtitle')}</p>

        {generalError && (
          <div className="auth-alert-error" role="alert" aria-live="assertive">
            <span aria-hidden="true">⚠️</span> {generalError}
          </div>
        )}

        {successMessage && (
          <div className="auth-alert-success" role="status" aria-live="polite">
            <span aria-hidden="true">✓</span> {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {register && (
            <div className="auth-field-group">
              <label htmlFor="auth-username">
                {t('auth.usernameLabel')} <span className="req-star">*</span>
              </label>
              <input
                id="auth-username"
                name="username"
                ref={usernameRef}
                type="text"
                value={username}
                onChange={(e) => handleChange('username', e.target.value.toLowerCase())}
                onBlur={() => handleBlur('username')}
                placeholder={t('auth.usernamePlaceholder')}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-required="true"
                aria-invalid={Boolean(errors.username)}
                aria-describedby={errors.username ? usernameErrorId : undefined}
                className={errors.username ? 'input-error' : ''}
                disabled={isSubmitting}
              />
              {errors.username && (
                <div id={usernameErrorId} className="input-error-msg" role="alert">
                  <span aria-hidden="true">⚠</span> {errors.username}
                </div>
              )}
            </div>
          )}

          <div className="auth-field-group">
            <label htmlFor="auth-email">
              {register ? t('auth.emailLabel') : t('auth.identifierLabel')}{' '}
              <span className="req-star">*</span>
            </label>
            <input
              id="auth-email"
              name={register ? 'email' : 'identifier'}
              ref={emailRef}
              type={register ? 'email' : 'text'}
              inputMode="email"
              value={email}
              onChange={(e) => handleChange('email', e.target.value)}
              onBlur={() => handleBlur('email')}
              placeholder={register ? t('auth.emailPlaceholder') : t('auth.identifierPlaceholder')}
              autoComplete={register ? 'email' : 'username'}
              autoCapitalize="none"
              spellCheck={false}
              aria-required="true"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? emailErrorId : undefined}
              className={errors.email ? 'input-error' : ''}
              disabled={isSubmitting}
            />
            {errors.email && (
              <div id={emailErrorId} className="input-error-msg" role="alert">
                <span aria-hidden="true">⚠</span> {errors.email}
              </div>
            )}
          </div>

          <div className="auth-field-group">
            <label htmlFor="auth-password">
              {t('auth.passwordLabel')} <span className="req-star">*</span>
            </label>
            <div className="password-input-wrapper">
              <input
                id="auth-password"
                name="password"
                ref={passwordRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => handleChange('password', e.target.value)}
                onBlur={() => handleBlur('password')}
                placeholder={t('auth.passwordPlaceholder')}
                autoComplete={register ? 'new-password' : 'current-password'}
                aria-required="true"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? passwordErrorId : undefined}
                className={errors.password ? 'input-error' : ''}
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('auth.hidePasswordAria') : t('auth.showPasswordAria')}
                title={showPassword ? t('auth.hidePasswordAria') : t('auth.showPasswordAria')}
                tabIndex={0}
              >
                {showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              </button>
            </div>
            {errors.password && (
              <div id={passwordErrorId} className="input-error-msg" role="alert">
                <span aria-hidden="true">⚠</span> {errors.password}
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            className="auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="btn-loading-flex">
                <span className="verdict-spin mr-2" aria-hidden="true">⏳</span> {t('auth.processing')}
              </span>
            ) : register ? (
              t('auth.registerBtn')
            ) : (
              t('auth.loginBtn')
            )}
          </Button>
        </form>

        <small className="auth-switch-prompt">
          {register ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
          <button
            type="button"
            className="text-link-btn"
            onClick={() => go(register ? '/login' : '/register')}
          >
            {register ? t('auth.loginNow') : t('auth.registerNow')}
          </button>
        </small>
      </section>
    </main>
  )
}
