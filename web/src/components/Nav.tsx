'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { roleLabels } from '@/lib/types';
import ThemeToggle from './ThemeToggle';

interface NavItem {
  href: string;
  label: string;
}

export default function Nav() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  const items: NavItem[] = [{ href: '/', label: 'Турниры' }];
  if (user?.role === 'organizer') {
    items.push({ href: '/tournaments/new', label: 'Новый турнир' });
    items.push({ href: '/sports', label: 'Виды спорта' });
  }
  if (user?.role === 'captain') items.push({ href: '/teams', label: 'Мои команды' });
  if (user?.role === 'referee') items.push({ href: '/referee', label: 'Кабинет судьи' });
  if (user) {
    items.push({ href: '/graphql', label: 'GraphQL' });
    items.push({ href: '/me', label: 'Личный раздел' });
  } else {
    items.push({ href: '/login', label: 'Войти' });
    items.push({ href: '/register', label: 'Регистрация' });
  }

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand" aria-label="TournamentHub, на главную">
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5h6v5h4M4 19h6v-5h4M14 10v4M14 12h6" />
            </svg>
          </span>
          <span className="brand-name">TournamentHub</span>
        </Link>
        <nav className="nav-links" aria-label="Основная навигация">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="topbar-user">
          {user && (
            <span className="user-chip">
              {user.displayName}
              <small>{roleLabels[user.role]}</small>
            </span>
          )}
          <ThemeToggle />
          {user && (
            <button type="button" className="ghost" onClick={handleLogout}>
              Выйти
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
