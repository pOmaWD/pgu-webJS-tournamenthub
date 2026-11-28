import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card stack">
      <h1>Страница не найдена</h1>
      <p>Такой страницы нет или она вам недоступна.</p>
      <p>
        <Link href="/">Вернуться в каталог турниров</Link>
      </p>
    </div>
  );
}
