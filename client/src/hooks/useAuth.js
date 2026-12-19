import { useCallback, useState } from 'react';
import { MIN_PASS, MAX_PASS, strengthOf } from '../utils/password';
import sha256Fallback from '../utils/sha256';

// Демо-аккаунты: регистрация и вход хранятся только в localStorage.
// Пароли хэшируются SHA-256 с индивидуальной солью — открытым текстом
// не хранятся. Это демо-безопасность, а не боевая: всё живёт в браузере.
const USERS_KEY = 'demo-accounts';
const SESSION_KEY = 'demo-session';

function readUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function newSalt() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPass(pass, salt) {
  const input = salt + ':' + pass;
  // Web Crypto доступен только в secure context (localhost/https);
  // по http:// в локальной сети используем чистый JS SHA-256
  if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(input);
}

export default function useAuth() {
  const [user, setUser] = useState(() => localStorage.getItem(SESSION_KEY));
  const [error, setError] = useState(null);
  const [mode, setMode] = useState('login'); // login | register

  const login = useCallback(async (name, pass) => {
    const trimmed = (name ?? '').trim();
    const users = readUsers();
    const rec = users[trimmed];
    if (!rec) { setError('Аккаунт не найден'); return false; }

    // Миграция старых аккаунтов с открытым паролем на хэш
    if (typeof rec.pass === 'string') {
      if (rec.pass !== pass) { setError('Неверный пароль'); return false; }
      const salt = newSalt();
      rec.salt = salt;
      rec.hash = await hashPass(pass, salt);
      delete rec.pass;
      writeUsers(users);
    } else if (rec.hash !== await hashPass(pass, rec.salt)) {
      setError('Неверный пароль');
      return false;
    }

    localStorage.setItem(SESSION_KEY, trimmed);
    setUser(trimmed);
    setError(null);
    return true;
  }, []);

  const registerAndLogin = useCallback(async (name, pass) => {
    const trimmed = (name ?? '').trim();
    if (trimmed.length < 3) { setError('Ник — минимум 3 символа'); return false; }
    if ((pass ?? '').length < MIN_PASS) {
      setError('Пароль — минимум ' + MIN_PASS + ' символов');
      return false;
    }
    if ((pass ?? '').length > MAX_PASS) {
      setError('Пароль — максимум ' + MAX_PASS + ' символов');
      return false;
    }
    const st = strengthOf(pass);
    if (st.checks.common || st.checks.repeats) {
      setError('Пароль слишком предсказуемый: он в списке частых паролей или состоит из повторов');
      return false;
    }
    if (st.score < 2) {
      setError('Пароль слишком слабый: добавь длину и разные типы символов');
      return false;
    }
    const users = readUsers();
    if (users[trimmed]) { setError('Такой ник уже занят'); return false; }

    const salt = newSalt();
    users[trimmed] = {
      salt,
      hash: await hashPass(pass, salt),
      createdAt: new Date().toISOString(),
    };
    writeUsers(users);
    localStorage.setItem(SESSION_KEY, trimmed);
    setUser(trimmed);
    setError(null);
    return true;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    setError(null);
  }, []);

  // Удаление аккаунта вместе со всеми его данными
  const removeAccount = useCallback(() => {
    const name = localStorage.getItem(SESSION_KEY);
    if (!name) return;
    if (!window.confirm('Удалить аккаунт «' + name + '» и все его данные безвозвратно?')) return;
    const users = readUsers();
    delete users[name];
    writeUsers(users);
    localStorage.removeItem('demo-wallet:' + name);
    localStorage.removeItem('demo-bets:' + name);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    setError(null);
  }, []);

  // Резервная копия всех демо-данных в JSON-файл
  const exportData = useCallback(() => {
    const data = {};
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('demo-')) data[key] = localStorage.getItem(key);
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hockey-arena-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }, []);

  // Восстановление из резервной копии
  const importData = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        let n = 0;
        for (const [k, v] of Object.entries(data)) {
          if (typeof v === 'string' && k.startsWith('demo-')) {
            localStorage.setItem(k, v);
            n++;
          }
        }
        window.alert('Импортировано ключей: ' + n + '. Страница будет перезагружена.');
        location.reload();
      } catch {
        window.alert('Файл не похож на резервную копию Hockey Arena.');
      }
    };
    reader.readAsText(file);
  }, []);

  return {
    user, error, setError, mode, setMode,
    login, registerAndLogin, logout, removeAccount, exportData, importData,
  };
}
