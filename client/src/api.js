// Единственная точка сетевых запросов фронта.
// API_BASE пуст при локальной разработке (работает Vite-прокси),
// а на деплое задаётся переменной окружения VITE_API_URL.
const API_BASE = import.meta.env.VITE_API_URL ?? '';

export async function getMatches(date) {
  const q = date ? '?date=' + date : '';
  const res = await fetch(API_BASE + '/api/matches' + q);
  if (!res.ok) throw new Error('Сервер ответил ' + res.status);
  return res.json();
}

export async function getMatchFeed(id) {
  const res = await fetch(API_BASE + '/api/matches/' + id + '/feed');
  if (!res.ok) throw new Error('Фид недоступен: ' + res.status);
  return res.json();
}

export async function getMatchResult(id) {
  const res = await fetch(API_BASE + '/api/matches/' + id + '/result');
  if (!res.ok) throw new Error('Результат недоступен: ' + res.status);
  return res.json();
}

export async function getStandings() {
  const res = await fetch(API_BASE + '/api/standings');
  if (!res.ok) throw new Error('Таблица недоступна: ' + res.status);
  return res.json();
}
