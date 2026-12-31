import { useState } from 'react';

interface SignInScreenProps {
  initialMode?: 'signin' | 'signup';
  allowBack?: boolean;
  onBack: () => void;
  onGuest: () => void;
  onSignedIn: (username: string, password: string, mode: 'signin' | 'signup') => Promise<void>;
}

export function SignInScreen({
  initialMode = 'signin',
  allowBack = true,
  onBack,
  onGuest,
  onSignedIn,
}: SignInScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await onSignedIn(username, password, mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen signin-screen">
      <header className="hero compact">
        {allowBack && (
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Home
          </button>
        )}
        <p className="eyebrow">Family account</p>
        <h1>{mode === 'signin' ? 'Sign in' : 'Create a family account'}</h1>
        <p className="lede">
          Keep both boys’ progress safe, even after a browser clear or on another device.
        </p>
      </header>

      <section className="settings-card signin-card">
        <label>
          Email or username
          <input
            value={username}
            autoComplete="username"
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="notice">{error}</p>}
        <button type="button" className="btn btn-play" disabled={busy} onClick={() => void submit()}>
          {mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setMode((current) => (current === 'signin' ? 'signup' : 'signin'))}
        >
          {mode === 'signin' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onGuest}>
          Continue as guest
        </button>
        <p className="notice">Guest progress stays on this device. You can create an account later and keep it.</p>
      </section>
    </main>
  );
}
