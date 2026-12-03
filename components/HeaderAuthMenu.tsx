'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type UserSummary = {
  id: string;
  displayName: string;
  email: string | null;
  mobile: string | null;
};

export default function HeaderAuthMenu() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (active) {
          setUser(d.user || null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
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
