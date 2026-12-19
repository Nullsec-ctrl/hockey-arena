import { useState } from 'react';
import { demoOdds } from '../utils/demoOdds';
import { formatStartTime } from '../utils/format';
import { formatCoins, getCurrency } from '../hooks/useWallet';
import { uid } from '../utils/uid';
import PlayFeed from './PlayFeed';

const OUTCOME_LABELS = { home: 'П1', draw: 'X', away: 'П2' };

const STATE_META = {
  LIVE: { label: 'LIVE', cls: 'live' },
  FUT: { label: 'Скоро', cls: 'fut' },
  FINAL: { label: 'Завершён', cls: 'final' },
  OFF: { label: 'Перенесён', cls: 'off' },
};

export default function MatchCard({ match, wallet, user }) {
  const [outcome, setOutcome] = useState('home');   // выбранный исход
  const [amount, setAmount] = useState(1);          // сумма в выбранной «валюте»
  const [saved, setSaved] = useState(false);        // плашка «сохранено»
  const [err, setErr] = useState(null);

  const canBet = match.state === 'FUT';             // ставить можно только до матча
  const meta = STATE_META[match.state] ?? { label: match.state, cls: 'fut' };
  const cur = getCurrency(wallet.currency);         // выбранная условная валюта
  const betsKey = 'demo-bets:' + user;              // ставки привязаны к аккаунту

  // Сумма всегда хранится в игровых монетах; ввод — в условных единицах валюты
  const stake = Math.round((Number(amount) || 0) * cur.rate);
  const invalidStake = !Number.isFinite(stake) || stake < 1 || stake > 10000;

  // Коэффициенты считает бэкенд из статистики NHL (или берёт из ручных настроек);
  // fallback — локальная заглушка (мок-режим)
  const odds = match.odds ?? {
    home: demoOdds(match.id, 'home'),
    draw: demoOdds(match.id, 'draw'),
    away: demoOdds(match.id, 'away'),
    prob: null,
  };

  function placeBet(e) {
    e.preventDefault();
    if (!Number.isFinite(stake) || stake < 1 || stake > 10000) {
      setErr('Сумма — от ' + (1 / cur.rate) + ' до ' + (10000 / cur.rate) + ' ' + cur.symbol + ' (усл.)');
      return;
    }
    if (!wallet.spend(stake)) {
      setErr('Недостаточно монет — нажми «＋ Пополнить» в шапке');
      return;
    }
    const bet = {
      id: uid(),
      matchId: match.id,
      title: match.home.abbrev + ' — ' + match.away.abbrev,
      outcome,
      odds: odds[outcome],
      amount: stake,
      createdAt: new Date().toISOString(),
      status: 'pending',   // ожидание результата матча
      demo: true,
    };
    const history = JSON.parse(localStorage.getItem(betsKey) ?? '[]');
    history.unshift(bet);
    localStorage.setItem(betsKey, JSON.stringify(history));
    setErr(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <article className={'match-card state-' + meta.cls}>
      <div className="card-head">
        <span className={'state-badge ' + meta.cls}>
          {match.state === 'LIVE' && <span className="pulse-dot" />}
          {meta.label}
          {match.state === 'LIVE' && match.period ? ' · ' + match.period + ' период' : ''}
        </span>
        <span className="card-time">{formatStartTime(match.startTimeUtc)}</span>
      </div>

      <div className="scoreboard">
        <div className="side">
          {match.home.logo
            ? <img className="team-logo" src={match.home.logo} alt="" loading="lazy" />
            : <span className="team-logo ph">🏒</span>}
          <span className="team-name">{match.home.name || match.home.abbrev}</span>
        </div>
        <div className="score-center">
          <span className="big-score">{match.home.score ?? '—'}</span>
          <span className="score-divider">:</span>
          <span className="big-score">{match.away.score ?? '—'}</span>
        </div>
        <div className="side">
          {match.away.logo
            ? <img className="team-logo" src={match.away.logo} alt="" loading="lazy" />
            : <span className="team-logo ph">🏒</span>}
          <span className="team-name">{match.away.name || match.away.abbrev}</span>
        </div>
      </div>

      <PlayFeed match={match} />

      {canBet ? (
        <form className="bet-panel" onSubmit={placeBet}>
          <div className="odds-row">
            {['home', 'draw', 'away'].map((side) => (
              <button
                type="button"
                key={side}
                className={outcome === side ? 'odd-btn active' : 'odd-btn'}
                onClick={() => { setOutcome(side); setErr(null); }}
              >
                <span className="odd-label">{OUTCOME_LABELS[side]}</span>
                <span className="odd-value">{odds[side]}</span>
                {odds.prob && (
                  <span className="odd-prob">{Math.round(odds.prob[side] * 100)}%</span>
                )}
              </button>
            ))}
          </div>
          {odds.model && (
            <p className="odds-note">
              Кэфы по статистике NHL · оверраунд{' '}
              {Math.round((odds.overround ?? 1.064) * 1000) / 10}% · учебный расчёт
            </p>
          )}
          <div className="bet-controls">
            <div className="amount-field">
              <span className="amount-cur">{cur.symbol}</span>
              <input
                type="number" min="0" step="any"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </div>
            <button type="submit" className="bet-submit" disabled={invalidStake}>
              {saved ? '✓ Сохранено' : 'Сделать ставку'}
            </button>
          </div>
          <p className="bet-amount-note">
            ≈ {stake.toLocaleString('ru-RU')} монет · баланс {formatCoins(wallet.coins, cur)} усл.
          </p>
          {err && <p className="bet-err">{err}</p>}
          {saved && <p className="saved-note">Демо-ставка сохранена · монеты списаны с игрового баланса</p>}
        </form>
      ) : (
        <p className="bet-closed">
          {match.state === 'FINAL' ? 'Матч завершён' : 'Приём ставок окончен'}
        </p>
      )}
    </article>
  );
}
