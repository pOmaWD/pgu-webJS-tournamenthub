import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ResourceStatus } from '@/lib/use-resource';

interface Props {
  status: ResourceStatus;
  error?: string;
  empty?: boolean;
  emptyText?: string;
  onRetry?: () => void;
  children: ReactNode;
}

export default function StateView({ status, error, empty, emptyText, onRetry, children }: Props) {
  if (status === 'loading') return <p aria-live="polite">Загрузка...</p>;
  if (status === 'forbidden') {
    return <p className="alert">У вас нет доступа к этим данным.</p>;
  }
  if (status === 'notfound') {
    return (
      <div className="alert" role="alert">
        <p>Объект не найден или недоступен.</p>
        <Link href="/">Вернуться в каталог</Link>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="alert" role="alert">
        <p>{error || 'Не удалось загрузить данные'}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Повторить
          </button>
        )}
      </div>
    );
  }
  if (empty) return <p className="muted">{emptyText ?? 'Данных пока нет.'}</p>;
  return <>{children}</>;
}
