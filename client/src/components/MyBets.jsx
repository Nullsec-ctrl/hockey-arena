import { useEffect, useState } from 'react';
import { getMatchResult } from '../api';

const OUTCOME_SHORT = { home: 'П1', away: 'П2', draw: 'X' };
const STATUS_META = {
  pending: { label: 'Ожидание', cls: 'pending' },
  won: { label: 'Выигрыш', cls: 'won' },
  lost: { label: 'Проигрыш', cls: 'lost' },
};

export default function MyBets({ wallet, user }) {
  const betsKey = 'demo-bets:' + user; // история привязана к аккаунту
  const [bets, setBets] = useState([]);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState(null);

  useEffect(() => {
    setBets(JSON.parse(localStorage.getItem(betsKey) ?? '[]'));
  }, [betsKey]);

  function persist(next) {
    localStorage.setItem(betsKey, JSON.stringify(next));
    setBets(next);
  }

  function clearAll() {
    localStorage.removeItem(betsKey);
    setBets([]);
  }

  // Расчёт ставок: сверяем исход с финальным счётом матча, зачисляем выигрыш
  async function checkResults() {
    setChecking(true);
    setNote(null);
    const next = bets.map((b) => ({ ...b }));
    let settled = 0;

    for (const b of next) {
      if (b.status === 'won' || b.status === 'lost') continue;
      try {
        const r = await getMatchResult(b.matchId);
        if (r && r.state === 'FINAL' && r.homeScore != null && r.awayScore != null) {
          const actual = r.homeScore > r.awayScore ? 'home' : r.homeScore < r.awayScore ? 'away' : 'draw';
          const won = actual === b.outcome;
          b.status = won ? 'won' : 'lost';
          if (won) wallet.credit(Math.round(Number(b.amount) * Number(b.odds)), 'Выигрыш по ставке');
          settled++;
        }
      } catch { /* матч ещё не в базе — пропускаем */ }
    }

    persist(next);
    setNote(settled > 0 ? `Рассчитано ставок: ${settled}` : 'Ставок к расчёту нет — матчи ещё не завершились.');
    setChecking(false);
  }

  const total = bets.reduce((s, b) => s + Number(b.amount || 0), 0);

  if (!bets.length) {
    return (
      <div className="state-box">
        <p>Ставок пока нет. Выбери матч и сделай демо-ставку.</p>
      </div>
    );
  }

  return (
    <div className="my-bets">
      <div className="bets-head">
        <h2>
          Мои ставки
          <span className="bets-count">{bets.length}</span>
        </h2>
        <div className="bets-total">
          <span>Всего на кону</span>
          <strong>{total} 🪙</strong>
        </div>
        <button className="check-btn" onClick={checkResults} disabled={checking}>
          {checking ? 'Проверяю…' : 'Проверить результаты'}
        </button>
        <button className="clear-btn" onClick={clearAll}>Очистить историю</button>
      </div>

      {note && <p className="bets-note">{note}</p>}

      <ul className="bets-list">
        {bets.map((b) => {
          const st = STATUS_META[b.status] ?? STATUS_META.pending;
          return (
            <li key={b.id} className="bet-item">
              <div className="bet-item-main">
                <span className="bet-title">{b.title}</span>
                <span className="bet-tags">
                  <span className="bet-outcome">{OUTCOME_SHORT[b.outcome] ?? b.outcome}</span>
                  <span className={'bet-status ' + st.cls}>{st.label}</span>
                  <span className="bet-demo-tag">DEMO</span>
                </span>
              </div>
              <div className="bet-item-meta">
                <span>Коэф. <strong>{b.odds}</strong></span>
                <span>Сумма <strong>{b.amount} 🪙</strong></span>
                <span>
                  Потенц. выигрыш{' '}
                  <strong className="win">{(Number(b.amount) * Number(b.odds)).toFixed(0)} 🪙</strong>
                </span>
                <span className="bet-date">{new Date(b.createdAt).toLocaleString('ru-RU')}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
