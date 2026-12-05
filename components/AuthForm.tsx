'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AUTH_CHANGED_EVENT } from './HeaderAuthMenu';

type Props = {
  nextPath: string;
  initialError?: string;
  googleEnabled: boolean;
};

const ERROR_TEXT: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is not configured on this server yet. Please sign in or create an account with your Email or Mobile Number & Password below.',
  oauth_state_mismatch: 'Sign-in session expired. Please try again.',
  google_failed: 'Could not complete Google Sign-In. Please try again or use Email / Mobile login below.',
  oauth_failed: 'Google sign-in failed. Please use Email or Mobile Number & Password below.',
};

export default function AuthForm({ nextPath, initialError, googleEnabled }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Register fields
  const [displayName, setDisplayName] = useState('');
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
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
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
          mobile,
          password,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not create account.');
      window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
      router.push(nextPath);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create account.');
      setBusy(false);
    }
  }

  const nextQuery = `?next=${encodeURIComponent(nextPath)}`;

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      const data = e.data;
      if (!data || data.type !== 'vikiora_oauth_done') return;
      setBusy(false);
      if (data.ok) {
        window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
        router.push(data.next || nextPath);
        router.refresh();
      } else {
        const code = String(data.error || 'google_failed');
        setErr(ERROR_TEXT[code] || 'Google sign-in failed. Please try again.');
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [nextPath, router]);

  function openGooglePopup() {
    setErr('');
    const w = 500;
    const h = 620;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
    const url = `/api/auth/oauth/google?popup=1&next=${encodeURIComponent(nextPath)}`;
    const win = window.open(
      url,
      'vikiora_google_oauth',
      `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,status=no`,
    );
    if (!win) {
      // Fallback to full redirect if popup was blocked by browser
      window.location.href = `/api/auth/oauth/google${nextQuery}`;
      return;
    }
    setBusy(true);
    const timer = window.setInterval(() => {
      if (win.closed) {
        window.clearInterval(timer);
        setBusy(false);
      }
    }, 500);
  }

  return (
    <div className="auth-shell">
      <div className="panel auth-card">
        <div className="eyebrow">Organizer &amp; Invitee Account</div>
        <h1 style={{ margin: '6px 0 6px', fontSize: 28 }}>
          {mode === 'login' ? 'Welcome back' : 'Create your free account'}
        </h1>
        <p className="muted small" style={{ margin: '0 0 18px' }}>
          Sign in with your <strong>Mobile Number</strong> (recommended) or Google to track all invitations you&apos;ve received, see today&apos;s functions at a glance, or create your own HTML &amp; video invites.
        </p>

        {/* Mode Switch Tabs */}
        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setErr(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setErr(''); }}
          >
            Create Account
          </button>
        </div>

        {/* Google Sign-In (Popup Modal) */}
        <div className="auth-social">
          <button
            type="button"
            className="auth-social-btn"
            disabled={busy}
            onClick={openGooglePopup}
            title={googleEnabled ? 'Continue with Google' : 'Google OAuth (configure GOOGLE_CLIENT_ID to activate)'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.57-5.12 3.57-8.59z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.98c-1.07.72-2.44 1.14-4.08 1.14-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.24 21.3 7.3 24 12 24z"/>
              <path fill="#FBBC05" d="M5.25 14.28A7.22 7.22 0 0 1 4.87 12c0-.79.14-1.56.38-2.28V6.64H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l3.98-3.08z"/>
              <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.3 0 3.24 2.7 1.27 6.64l3.98 3.08c.95-2.85 3.61-4.97 6.75-4.97z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <div className="auth-divider">
          <span>or with Mobile Number &amp; Password</span>
        </div>

        {err && (
          <div className="notice bad" role="alert" style={{ marginBottom: 14 }}>
            {err}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={submitLogin}>
            <div className="field">
              <label htmlFor="auth-id">WhatsApp Mobile Number</label>
              <input
                id="auth-id"
                type="tel"
                autoComplete="tel"
                placeholder="+91 9876543210"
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
                  className="auth-pw-toggle"
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn primary auth-submit"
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

            <div className="field">
              <label htmlFor="reg-mobile">
                WhatsApp Mobile Number <span className="hint">(must be your WhatsApp number)</span>
              </label>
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
                  className="auth-pw-toggle"
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn primary auth-submit"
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
