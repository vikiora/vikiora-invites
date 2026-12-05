'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

type UserSummary = {
  id: string;
  displayName: string;
  email: string | null;
  mobile: string | null;
};

export const AUTH_CHANGED_EVENT = 'vikiora:auth-changed';

export default function HeaderAuthMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loaded, setLoaded] = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' });
      const d = await r.json();
      setUser(d.user || null);
    } catch {
      /* ignore transient fetch error */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe, pathname]);

  useEffect(() => {
    const onAuthChange = () => { fetchMe(); };
    const onFocus = () => { fetchMe(); };
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChange);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchMe]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    setUser(null);
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
    router.push('/');
    router.refresh();
  }

  if (!loaded) return null;

  if (!user) {
    return (
      <Link href="/login" className="nav-auth-link">
        Sign In
      </Link>
    );
  }

  const firstName = user.displayName.split(' ')[0] || 'Account';
  return (
    <span className="nav-auth-user">
      <Link
        href="/account"
        className="nav-auth-pill"
        title={`My Invitations & Guest Book (${user.email || user.mobile || user.displayName})`}
      >
        {firstName}
      </Link>
      <button type="button" className="nav-auth-out" onClick={logout}>
        Sign Out
      </button>
    </span>
  );
}
