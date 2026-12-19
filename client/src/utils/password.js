// Проверка надёжности пароля в духе современных стандартов (NIST 800-63B):
// главный фактор — длина (от 12 символов), плюс чёрный список самых частых
// паролей, детекция повторов и последовательностей, учёт разнообразия
// классов символов (строчные, заглавные, цифры, спецсимволы).
export const MIN_PASS = 12;
export const MAX_PASS = 64;

const COMMON = [
  'password123456', 'password12345', 'password12345678', '123456789012',
  '1234567890123', '12345678901234', '123456789012345', 'qwertyuiopas',
  'qwerty123456', 'qwertyuiop1234', '111111111111', '000000000000',
  'aaaaaaaaaaaa', 'passwordpassword', 'adminadmin1234', 'letmein123456',
  'iloveyou123456', 'dragon12345678', 'monkey12345678', 'welcome123456',
  'superman123456', 'batman12345678', 'football123456', 'baseball123456',
  'soccer12345678', 'hockey12345678', 'asdfghjkl1234', 'zxcvbnm123456',
  '1234567890abcd', 'abcd1234567890', 'master12345678', 'shadow12345678',
];

const SEQ_LETTERS = /(?:abcde|bcdef|cdefg|defgh|efghi|fghij|ghijk|hijkl|ijklm|jklmn|klmno|lmnop|mnopq|nopqr|opqrs|pqrst|qrstu|rstuv|stuvw|tuvwx|uvwxy|vwxyz)/i;
const SEQ_DIGITS = /(?:01234|12345|23456|34567|45678|56789|67890|78901|89012)/;

export function strengthOf(pass) {
  const p = pass ?? '';

  const checks = {
    length: p.length >= MIN_PASS,
    long: p.length >= 16,
    variety: 0,
    common: COMMON.includes(p.toLowerCase()),
    repeats: /(.)\1{4,}/.test(p) || SEQ_LETTERS.test(p) || SEQ_DIGITS.test(p),
  };

  if (/[a-z]/.test(p)) checks.variety++;
  if (/[A-Z]/.test(p)) checks.variety++;
  if (/\d/.test(p)) checks.variety++;
  if (/[^A-Za-z0-9]/.test(p)) checks.variety++;

  let score = 0;
  if (checks.length) score++;                 // базовые 12+ символов
  if (checks.long) score += 2;                // 16+ символов — главный бонус
  if (checks.variety >= 2) score++;           // два класса символов
  if (checks.variety >= 4) score++;           // все четыре класса
  if (!checks.common && !checks.repeats && checks.variety >= 2) score++;

  // Частый пароль или предсказуемый шаблон — не выше «слабого»
  if (checks.common || checks.repeats) score = Math.min(score, 1);

  const level = score <= 1 ? 0 : score <= 2 ? 1 : score <= 4 ? 2 : 3;
  const labels = ['Слабый', 'Средний', 'Хороший', 'Отличный'];

  return { score, level, label: labels[level], checks };
}
