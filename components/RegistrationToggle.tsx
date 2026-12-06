'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'

type RegistrationToggleProps = {
  enabled: boolean
}

export function RegistrationToggle({ enabled }: RegistrationToggleProps) {
  const [password, setPassword] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  async function updateRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return

    setIsSaving(true)
    setError('')
    try {
      const response = await fetch('/api/registration-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, password }),
      })

      if (response.ok) {
        window.location.replace('/')
        return
      }

      if (response.status === 401) {
        setError('The password is incorrect. Try again.')
      } else if (response.status === 429) {
        setError('Too many attempts. Wait a little while, then try again.')
      } else if (response.status === 503) {
        setError('The password control is not configured. Follow the setup steps in docs/FIREBASE_SETUP.md.')
      } else {
        setError('Could not save this setting. Check your connection and try again.')
      }
    } catch (updateError) {
      console.error('Updating the global name-entry setting failed.', updateError)
      setError('Could not connect to save this setting. Check your connection and try again.')
    } finally {
      setPassword('')
      setIsSaving(false)
    }
  }

  const action = enabled ? 'enable' : 'disable'

  return (
    <main className="app-shell">
      <nav className="topbar" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="VAULT home">VAULT</Link>
      </nav>
      <section className="workspace" aria-labelledby="registration-toggle-title">
        <h1 id="registration-toggle-title">
          {enabled ? 'Enable name adding?' : 'Disable name adding?'}
        </h1>
        <p className="lede">
          {enabled
            ? 'This will let people add names to the draw again.'
            : 'This will stop new names from being added to the draw.'}
        </p>
        <form className="add-form" onSubmit={updateRegistration}>
          <label className="sr-only" htmlFor="registration-password">Password</label>
          <input
            id="registration-password"
            type="password"
            autoComplete="current-password"
            maxLength={256}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            required
            disabled={isSaving}
          />
          <button type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : `Confirm ${action}`}
          </button>
          {error && <p className="form-feedback" role="alert">{error}</p>}
        </form>
        <p><Link href="/">Cancel and return to the draw</Link></p>
      </section>
    </main>
  )
}
