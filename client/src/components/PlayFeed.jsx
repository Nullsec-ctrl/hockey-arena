import { useEffect, useState } from 'react';
import { getMatchFeed } from '../api';

// Словарь событий play-by-play NHL → иконка и подпись
const TYPE_META = {
  goal: { icon: '🥅', label: 'ГОЛ' },
  penalty: { icon: '🚨', label: 'Удаление' },
  'shot-on-goal': { icon: '💥', label: 'Бросок' },
  save: { icon: '🧤', label: 'Сейв' },
  faceoff: { icon: '🏒', label: 'Вбрасывание' },
  'blocked-shot': { icon: '🛡️', label: 'Блок' },
  'missed-shot': { icon: '🎯', label: 'Мимо' },
  hit: { icon: '💪', label: 'Силовой' },
  giveaway: { icon: '↩️', label: 'Потеря' },
  takeaway: { icon: '⚡', label: 'Перехват' },
  'period-start': { icon: '▶️', label: 'Начало периода' },
  'period-end': { icon: '⏸️', label: 'Перерыв' },
  'game-end': { icon: '🏁', label: 'Матч окончен' },
};

export default function PlayFeed({ match }) {
  const [feed, setFeed] = useState(null);

  useEffect(() => {
    // Фид есть только у начавшихся матчей
    if (match.state !== 'LIVE' && match.state !== 'FINAL') return;

    let alive = true; // защита от обновления после размонтирования
    const load = () =>
      getMatchFeed(match.id)
        .then((d) => { if (alive) setFeed(d); })
        .catch(() => {}); // нет фида — просто не показываем блок

    load();
    // Для LIVE-матчей подтягиваем события каждые 30 секунд
    const timer = match.state === 'LIVE' ? setInterval(load, 30000) : null;
    return () => { alive = false; if (timer) clearInterval(timer); };
  }, [match.id, match.state]);

  if (!feed || !feed.plays || feed.plays.length === 0) return null;

  const recent = feed.plays.slice(-4).reverse(); // последние 4 события, свежие сверху

  return (
    <div className="play-feed">
      <div className="feed-title">
        <span className="feed-dot" />
        Мини-трансляция
        {feed.period ? ' · ' + feed.period + ' период' : ''}
      </div>
      <ul className="feed-list">
        {recent.map((p) => {
          const meta = TYPE_META[p.type] ?? { icon: '📌', label: 'Событие' };
          const team = p.teamId
            ? p.teamId === match.home.id ? match.home.abbrev : match.away.abbrev
            : '';
          return (
            <li key={p.id} className={'feed-item ' + p.type}>
              <span className="feed-icon">{meta.icon}</span>
              <span className="feed-label">{meta.label}</span>
              {team && <span className="feed-team">{team}</span>}
              <span className="feed-time">{p.period}п · {p.time}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
