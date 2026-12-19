import { useEffect, useMemo, useState } from 'react';
import DemoBanner from './components/DemoBanner';
import MatchCard from './components/MatchCard';
import MyBets from './components/MyBets';
import Standings from './components/Standings';
import WalletBar from './components/WalletBar';
import AuthScreen from './components/AuthScreen';
import useWallet from './hooks/useWallet';
import useAuth from './hooks/useAuth';
import { getMatches } from './api';
import { addDays, toMoscowDate } from './utils/format';
import './App.css';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'LIVE', label: 'LIVE' },
  { id: 'FUT', label: 'Предстоящие' },
  { id: 'FINAL', label: 'Завершённые' },
];

export default function App() {
  const auth = useAuth();

  // Пока не вошёл — экран входа/регистрации
  if (!auth.user) {
    return (
      <div className="app">
        <DemoBanner />
        <AuthScreen auth={auth} />
      </div>
    );
  }

  return <Arena user={auth.user} onLogout={auth.logout} onDeleteAccount={auth.removeAccount} />;
}

function Arena({ user, onLogout, onDeleteAccount }) {
  const wallet = useWallet(user);                                  // кошелёк этого аккаунта
  const [tab, setTab] = useState('matches');                       // matches | standings | mybets
  const [date, setDate] = useState(() => toMoscowDate(new Date())); // сегодня (МСК)
  const [filter, setFilter] = useState('all');
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0); // для кнопки «Повторить»

  useEffect(() => {
    setLoading(true);
    setError(null);
    getMatches(date)
      .then(setMatches)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [date, tick]);

  const visible = useMemo(
    () => (filter === 'all' ? matches : matches.filter((m) => m.state === filter)),
    [matches, filter],
  );

  const liveCount = matches.filter((m) => m.state === 'LIVE').length;
  const dateLabel = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'full' })
    .format(new Date(date + 'T12:00:00'));

  return (
    <div className="app">
      <DemoBanner />

      <header className="site-header">
        <div className="brand">
          <span className="brand-icon">🏒</span>
          <span className="brand-name">HOCKEY <em>ARENA</em></span>
        </div>
        <nav className="tabs">
          <button className={tab === 'matches' ? 'tab active' : 'tab'} onClick={() => setTab('matches')}>
            Матчи
            {liveCount > 0 && <span className="tab-live">{liveCount}</span>}
          </button>
          <button className={tab === 'standings' ? 'tab active' : 'tab'} onClick={() => setTab('standings')}>
            Команды
          </button>
          <button className={tab === 'mybets' ? 'tab active' : 'tab'} onClick={() => setTab('mybets')}>
            Мои ставки
          </button>
        </nav>
        <WalletBar wallet={wallet} user={user} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />
      </header>

      {tab === 'mybets' ? (
        <main className="main">
          <MyBets wallet={wallet} user={user} />
        </main>
      ) : tab === 'standings' ? (
        <main className="main">
          <Standings />
        </main>
      ) : (
        <main className="main">
          <div className="toolbar">
            <div className="date-nav">
              <button className="date-btn" onClick={() => setDate(addDays(date, -1))}>‹ Вчера</button>
              <span className="date-current">{dateLabel}</span>
              <button className="date-btn" onClick={() => setDate(addDays(date, 1))}>Завтра ›</button>
              <button className="date-btn refresh" onClick={() => setTick((t) => t + 1)} title="Обновить данные">
                ⟳
              </button>
            </div>
            <div className="filters">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  className={filter === f.id ? 'filter active' : 'filter'}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="state-box">
              <div className="spinner" />
              <p>Загрузка матчей…</p>
            </div>
          ) : error ? (
            <div className="state-box">
              <p className="error">Ошибка: {error.message}</p>
              <button className="date-btn" onClick={() => setTick((t) => t + 1)}>Повторить</button>
            </div>
          ) : visible.length === 0 ? (
            <div className="state-box">
              <p>Матчей не найдено.</p>
            </div>
          ) : (
            <div className="match-list">
              {visible.map((m) => <MatchCard key={m.id} match={m} wallet={wallet} user={user} />)}
            </div>
          )}
        </main>
      )}

      <footer className="footer">
        <p>
          <strong>HOCKEY ARENA</strong> — учебный проект. Сайт не является букмекерской
          конторой, не принимает ставки и не проводит платежи. Баланс, «пополнения» и
          ставки — игровые монеты в вашем браузере, без денежной стоимости. Коэффициенты
          рассчитаны из открытой статистики NHL в учебных целях и не являются предложением
          заключить пари.
        </p>
      </footer>
    </div>
  );
}
