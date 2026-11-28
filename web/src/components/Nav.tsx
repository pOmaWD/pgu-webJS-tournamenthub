'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { roleLabels } from '@/lib/types';

export default function Nav() {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  return (
    <nav className="nav">
      <Link href="/">Турниры</Link>
      {user?.role === 'organizer' && <Link href="/tournaments/new">Новый турнир</Link>}
      {user?.role === 'organizer' && <Link href="/sports">Виды спорта</Link>}
      {user?.role === 'captain' && <Link href="/teams">Мои команды</Link>}
      {user?.role === 'referee' && <Link href="/referee">Кабинет судьи</Link>}
      {user && <Link href="/graphql">GraphQL</Link>}
      {user && <Link href="/me">Личный раздел</Link>}
      <span className="spacer" />
      {user ? (
        <>
          <span>
            {user.displayName} ({roleLabels[user.role]})
          </span>
          <button type="button" onClick={handleLogout}>
            Выйти
          </button>
        </>
      ) : (
        <>
          <Link href="/login">Войти</Link>
          <Link href="/register">Регистрация</Link>
        </>
      )}
    </nav>
  );
}
