'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Props = {
  nextPath: string;
  initialError?: string;
  googleEnabled: boolean;
  appleEnabled: boolean;
};

const ERROR_TEXT: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is not configured on this server yet. Please sign in or create an account with your Email or Mobile Number & Password below.',
  apple_not_configured:
    'Apple Sign-In is not configured on this server yet. Please sign in or create an account with your Email or Mobile Number & Password below.',
  oauth_state_mismatch: 'Sign-in session expired. Please try again.',
  google_failed: 'Could not complete Google Sign-In. Please try again or use Email / Mobile login below.',
  apple_failed: 'Could not complete Apple Sign-In. Please try again or use Email / Mobile login below.',
  oauth_failed: 'Social sign-in failed. Please use Email or Mobile Number & Password below.',
};

export default function AuthForm({ nextPath, initialError, googleEnabled, appleEnabled }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [regChannel, setRegChannel] = useState<'email' | 'mobile'>('email');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Register fields
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(initialError ? ERROR_TEXT[initialError] || initialError : '');

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not sign in.');
      router.push(nextPath);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not sign in.');
      setBusy(false);
    }
  }

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          displayName,
          email: regChannel === 'email' ? email : email || undefined,
          mobile: regChannel === 'mobile' ? mobile : mobile || undefined,
          password,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not create account.');
      router.push(nextPath);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create account.');
      setBusy(false);
    }
  }

  const nextQuery = `?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="auth-shell">
      <div className="panel auth-card">
        <div className="eyebrow">Sign in to create your invitation</div>
        <h1 style={{ margin: '6px 0 6px', fontSize: 28 }}>
          {mode === 'login' ? 'Welcome back' : 'Create your free account'}
        </h1>
        <p className="muted small" style={{ margin: '0 0 18px' }}>
          Previewing templates is always free without an account. Sign in once to save your invitation, organize photos, and track RSVPs — payment is only needed if you choose to upgrade later.
        </p>

        {/* Social Login Buttons */}
        <div className="auth-social">
          <a
            className="btn auth-social-btn"
            href={`/api/auth/oauth/google${nextQuery}`}
            title={googleEnabled ? 'Sign in with Google' : 'Google OAuth (configure GOOGLE_CLIENT_ID to activate)'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.57-5.12 3.57-8.59z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.98c-1.07.72-2.44 1.14-4.08 1.14-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.24 21.3 7.3 24 12 24z"/>
              <path fill="#FBBC05" d="M5.25 14.28A7.22 7.22 0 0 1 4.87 12c0-.79.14-1.56.38-2.28V6.64H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l3.98-3.08z"/>
              <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.3 0 3.24 2.7 1.27 6.64l3.98 3.08c.95-2.85 3.61-4.97 6.75-4.97z"/>
            </svg>
            <span>Continue with Google</span>
          </a>
          <a
            className="btn auth-social-btn"
            href={`/api/auth/oauth/apple${nextQuery}`}
            title={appleEnabled ? 'Sign in with Apple' : 'Apple OAuth (configure APPLE_CLIENT_ID to activate)'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M16.37 1.64c0 1.14-.42 2.21-1.26 3.07-.9.94-2.06 1.48-3.19 1.39-.05-.13-.07-.29-.07-.45 0-1.09.47-2.24 1.32-3.05.43-.42.98-.77 1.62-.98.64-.22 1.25-.33 1.53-.35.03.13.05.25.05.37zm3.45 15.86c-.34.78-.75 1.5-1.22 2.17-.64.91-1.17 1.54-1.58 1.89-.63.58-1.31.88-2.03.9-.52 0-1.15-.15-1.88-.45-.73-.3-1.4-.45-2.02-.45-.65 0-1.34.15-2.08.45-.74.3-1.33.46-1.78.47-.7.03-1.39-.28-2.07-.93-.44-.39-.99-1.05-1.64-1.97-.7-.99-1.28-2.14-1.73-3.44-.48-1.4-.72-2.76-.72-4.07 0-1.51.38-2.81 1.13-3.91.59-.86 1.38-1.54 2.36-2.04.98-.5 2.04-.76 3.18-.78.62 0 1.44.19 2.46.57 1.02.38 1.68.57 1.97.57.22 0 .95-.22 2.18-.67 1.17-.42 2.15-.59 2.96-.52 2.19.18 3.84 1.04 4.94 2.59-1.96 1.19-2.93 2.86-2.91 4.99.02 1.66.62 3.04 1.8 4.14.54.51 1.16.91 1.87 1.19-.15.44-.31.86-.49 1.29z"/>
            </svg>
            <span>Continue with Apple</span>
          </a>
        </div>

        <div className="auth-divider">
          <span>or use Email or Mobile Number &amp; Password</span>
        </div>

        {/* Mode Switch Tabs */}
        <div className="pm-tabs" role="tablist" style={{ marginBottom: 14 }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`pm-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setErr(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`pm-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setErr(''); }}
          >
            Create Account
          </button>
        </div>

        {err && (
          <div className="notice bad" role="alert" style={{ marginBottom: 14 }}>
            {err}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={submitLogin}>
            <div className="field">
              <label htmlFor="auth-id">Email Address or Mobile Number</label>
              <input
                id="auth-id"
                type="text"
                autoComplete="username"
                placeholder="you@example.com or +91 9876543210"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="auth-pw">Password</label>
              <div className="auth-pw-row">
                <input
                  id="auth-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn primary"
              style={{ width: '100%', marginTop: 18 }}
              disabled={busy}
            >
              {busy ? 'Signing in…' : 'Sign In & Continue'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitRegister}>
            <div className="field">
              <label htmlFor="reg-name">Your Full Name</label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Vikram Sharma"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="row" style={{ gap: 8, marginTop: 12 }}>
              <button
                type="button"
                className={`btn small ${regChannel === 'email' ? 'primary' : ''}`}
                onClick={() => setRegChannel('email')}
              >
                Use Email
              </button>
              <button
                type="button"
                className={`btn small ${regChannel === 'mobile' ? 'primary' : ''}`}
                onClick={() => setRegChannel('mobile')}
              >
                Use Mobile Number
              </button>
            </div>

            {regChannel === 'email' ? (
              <>
                <div className="field">
                  <label htmlFor="reg-email">Email Address</label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="reg-mob-opt">Mobile Number <span className="hint">(optional — lets you sign in with mobile too)</span></label>
                  <input
                    id="reg-mob-opt"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="reg-mobile">Mobile Number</label>
                  <input
                    id="reg-mobile"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="reg-email-opt">Email Address <span className="hint">(optional)</span></label>
                  <input
                    id="reg-email-opt"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="reg-pw">Create Password <span className="hint">(min 6 characters)</span></label>
              <div className="auth-pw-row">
                <input
                  id="reg-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn primary"
              style={{ width: '100%', marginTop: 18 }}
              disabled={busy}
            >
              {busy ? 'Creating account…' : 'Create Account & Continue'}
            </button>
          </form>
        )}

        <p className="muted small" style={{ marginTop: 16, textAlign: 'center', marginBottom: 0 }}>
          Want to browse templates first? <Link href="/templates">Explore all templates</Link>
        </p>
      </div>
    </div>
  );
}
