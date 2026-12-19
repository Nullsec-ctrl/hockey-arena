import { useCallback, useRef, useState } from 'react';
import { uid } from '../utils/uid';

// Игровой кошелёк: только виртуальные монеты, только localStorage.
// Данные привязаны к аккаунту (username), чтобы при смене аккаунта ничего не слетало.
//
// Валюты ниже — ЧИСТО КОСМЕТИЧЕСКОЕ отображение: реальные названия
// и символы, но курс вымышленный, и все суммы помечены «усл.».
// Внутри всё считается в игровых монетах.
const MAX_COINS = 1_000_000;
const START_COINS = 10_000;

export const CURRENCIES = [
  { id: 'COIN', icon: '🪙', symbol: '🪙', label: 'Монеты', rate: 1, decimals: 0 },
  { id: 'RUB', icon: '🇷🇺', symbol: '₽', label: 'Рубль', rate: 100, decimals: 2 },
  { id: 'USD', icon: '🇺🇸', symbol: '$', label: 'Доллар', rate: 10000, decimals: 2 },
  { id: 'EUR', icon: '🇪🇺', symbol: '€', label: 'Евро', rate: 12000, decimals: 2 },
  { id: 'GBP', icon: '🇬🇧', symbol: '£', label: 'Фунт', rate: 14000, decimals: 2 },
  { id: 'CNY', icon: '🇨🇳', symbol: '¥', label: 'Юань', rate: 1400, decimals: 2 },
  { id: 'JPY', icon: '🇯🇵', symbol: '¥', label: 'Иена', rate: 70, decimals: 0 },
  { id: 'KZT', icon: '🇰🇿', symbol: '₸', label: 'Тенге', rate: 20, decimals: 0 },
  { id: 'TRY', icon: '🇹🇷', symbol: '₺', label: 'Лира', rate: 400, decimals: 2 },
  { id: 'BTC', icon: '🟠', symbol: '₿', label: 'Биткоин', rate: 10000000, decimals: 8 },
  { id: 'ETH', icon: '💠', symbol: 'Ξ', label: 'Эфир', rate: 300000, decimals: 6 },
];

export function getCurrency(id) {
  return CURRENCIES.find((c) => c.id === id) ?? CURRENCIES[0];
}

// Монеты → отображаемая сумма в выбранной «валюте» (условной)
export function formatCoins(coins, cur) {
  const value = (coins / cur.rate).toLocaleString('ru-RU', {
    maximumFractionDigits: cur.decimals,
  });
  return value + ' ' + cur.symbol;
}

function load(key) {
  try {
    const w = JSON.parse(localStorage.getItem(key));
    if (w && typeof w.coins === 'number') return w;
  } catch { /* повреждённые данные — начинаем заново */ }
  return { coins: START_COINS, currency: 'COIN', tx: [] };
}

function pushTx(w, kind, amount, note) {
  return {
    ...w,
    coins: kind === 'spend' ? Math.max(0, w.coins - amount) : Math.min(MAX_COINS, w.coins + amount),
    tx: [{ id: uid(), kind, amount, note, at: new Date().toISOString() }, ...(w.tx ?? [])].slice(0, 50),
  };
}

export default function useWallet(username) {
  const key = 'demo-wallet:' + (username ?? 'guest');
  const [wallet, setWallet] = useState(() => load(key));
  const coinsRef = useRef(wallet.coins);
  coinsRef.current = wallet.coins;

  // Функциональное обновление + немедленная запись в localStorage
  const commit = useCallback((updater) => {
    setWallet((w) => {
      const next = updater(w);
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }, [key]);

  // Бесплатное демо-пополнение игровыми монетами
  const deposit = useCallback((amount, note) => {
    commit((w) => pushTx(w, 'deposit', amount, note ?? 'Демо-пополнение'));
  }, [commit]);

  // Списание на демо-ставку; false — не хватило монет
  const spend = useCallback((amount, note) => {
    if (coinsRef.current < amount) return false;
    commit((w) => pushTx(w, 'spend', amount, note ?? 'Демо-ставка'));
    return true;
  }, [commit]);

  // Зачисление выигрыша по рассчитанной ставке
  const credit = useCallback((amount, note) => {
    commit((w) => pushTx(w, 'credit', amount, note ?? 'Выигрыш'));
  }, [commit]);

  const setCurrency = useCallback((id) => {
    commit((w) => ({ ...w, currency: id }));
  }, [commit]);

  return {
    coins: wallet.coins,
    currency: wallet.currency ?? 'COIN',
    tx: wallet.tx ?? [],
    deposit,
    spend,
    credit,
    setCurrency,
  };
}
