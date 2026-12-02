export const TIME_ZONE = 'Asia/Almaty';

export function formatDateTime(value: string | null | undefined) {
  if (!value) return 'не назначено';
  return new Date(value).toLocaleString('ru-RU', { timeZone: TIME_ZONE });
}

export function almatyInputToIso(value: string) {
  return `${value}:00+05:00`;
}

export function scoreLabel(home: number | null, away: number | null) {
  return home === null || away === null ? 'нет результата' : `${home} : ${away}`;
}
