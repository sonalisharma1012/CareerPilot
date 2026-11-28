import { useState } from 'react'
import { apiRequest, storeAuthToken } from '../lib/api'
import './AuthPage.css'

function AuthBrand() {
  return (
    <a className="auth-brand" href="/" aria-label="CareerPilot home">
      <span className="auth-brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M5 22.5 15.8 5l4.1 6.6L26 5l-4.5 22H5Z" />
          <path d="M12.2 17.5h8.3" />
        </svg>
      </span>
      <span>career<span>pilot</span></span>
    </a>
  )
}

function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setFieldErrors({})

    const payload = isSignup
      ? { name: name.trim(), email: email.trim(), password }
      : { email: email.trim(), password }

    setIsLoading(true)
    try {
      const result = await apiRequest(`/api/auth/${isSignup ? 'signup' : 'login'}`, {
        method: 'POST',
        body: payload,
        authenticated: false,
      })
      if (
        typeof result.token !== 'string'
        || !result.token
        || !result.user
        || typeof result.user.id !== 'string'
        || typeof result.user.name !== 'string'
        || typeof result.user.email !== 'string'
      ) {
        throw new Error('The server did not return a valid account session.')
      }
      storeAuthToken(result.token)
      setPassword('')
      window.location.assign('/dashboard')
    } catch (error) {
      const errors = {}
      for (const item of error.fields || []) {
        if (item.field && item.message) {
          errors[item.field] = item.message
        }
      }
      setFieldErrors(errors)
      setMessage(error.message || 'Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-header">
        <AuthBrand />
        <a className="auth-home-link" href="/">Home</a>
      </header>

      <section className="auth-card" aria-labelledby="auth-title">
        <span className="auth-eyebrow">YOUR PLACEMENT JOURNEY STARTS HERE</span>
        <h1 id="auth-title">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-description">
          {isSignup
            ? 'Apni preparation ko ek jagah organize karna shuru karein.'
            : 'Apne CareerPilot workspace mein sign in karein.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignup && (
            <label className="auth-field">
              <span>Full name</span>
              <input
                autoComplete="name"
                maxLength={100}
                name="name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
              />
              {fieldErrors.name && <small id="auth-name-error">{fieldErrors.name}</small>}
            </label>
          )}

          <label className="auth-field">
            <span>Email</span>
            <input
              autoComplete="email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
            />
            {fieldErrors.email && <small id="auth-email-error">{fieldErrors.email}</small>}
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              minLength={isSignup ? 8 : undefined}
              name="password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
            />
            {isSignup && <small>At least 8 characters.</small>}
            {fieldErrors.password && <small id="auth-password-error">{fieldErrors.password}</small>}
          </label>

          {message && (
            <p className="auth-message" role="alert">
              {message}
            </p>
          )}

          <button className="button button-primary auth-submit" type="submit" disabled={isLoading}>
            {isLoading
              ? (isSignup ? 'Account bana rahe hain...' : 'Sign in ho raha hai...')
              : (isSignup ? 'Create account' : 'Sign in')}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? 'Pehle se account hai?' : 'CareerPilot par naye hain?'}{' '}
          <a href={isSignup ? '/login' : '/signup'}>
            {isSignup ? 'Sign in' : 'Create account'}
          </a>
        </p>
      </section>
    </main>
  )
}

export default AuthPage
