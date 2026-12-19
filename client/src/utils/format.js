// Время матча: NHL отдаёт UTC, показываем в зоне Москвы
export function formatStartTime(utc) {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(utc));
}

// Сегодняшняя дата в московской зоне как YYYY-MM-DD (для запроса к API)
export function toMoscowDate(d) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

// Прибавить/отнять n дней от строки YYYY-MM-DD
export function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00'); // полдень, чтобы не ловить переходы времени
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
