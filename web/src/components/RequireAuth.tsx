'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import type { Role } from '@/lib/types';

interface Props {
  roles?: Role[];
  children: ReactNode;
}

export default function RequireAuth({ roles, children }: Props) {
  const { user } = useAuth();
  if (!user) {
    return (
      <div className="card">
        <p>
          Эта страница доступна после входа. <Link href="/login">Войти</Link>
        </p>
      </div>
    );
  }
  if (roles && !roles.includes(user.role)) {
    return <p className="alert">У вашей роли нет доступа к этой странице.</p>;
  }
  return <>{children}</>;
}
