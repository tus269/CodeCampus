import { Component, ErrorInfo, ReactNode } from 'react'
import { translateInstant } from '../../i18n'
import { go } from '../../utils/router'
import { Button } from './Button'

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an unhandled application error:', error, errorInfo)
    this.setState({ errorInfo })
  }

  handleReload = () => {
    window.location.reload()
  }

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    go('/')
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <main className="error-boundary-screen" role="alert">
          <div className="error-boundary-box">
            <div className="error-boundary-badge">
              <span className="error-dot" aria-hidden="true" />
              <span>{translateInstant('common.errorBoundaryBadge')}</span>
            </div>

            <h1 className="error-boundary-title">{translateInstant('common.errorBoundaryTitle')}</h1>

            <p className="error-boundary-desc">
              {translateInstant('common.errorBoundaryDesc')}
            </p>

            {this.state.error && (
              <div className="error-boundary-debug">
                <b>{translateInstant('common.errorBoundaryDetail')}</b>
                <pre>{this.state.error.message}</pre>
              </div>
            )}

            <div className="error-boundary-actions">
              <Button variant="primary" onClick={this.handleReload}>
                <span aria-hidden="true">↻</span> {translateInstant('common.reloadPage')}
              </Button>
              <Button variant="secondary" onClick={this.handleGoHome}>
                {translateInstant('common.backHome')}
              </Button>
            </div>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
