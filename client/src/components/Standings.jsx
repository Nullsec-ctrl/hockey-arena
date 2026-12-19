import { useEffect, useState } from 'react';
import { getStandings } from '../api';

// Последние 10 матчей: W — победа, L — поражение (по данным NHL)
function formChips(row) {
  const chips = [];
  for (let i = 0; i < row.l10Wins; i++) chips.push('W');
  for (let i = 0; i < row.l10Losses; i++) chips.push('L');
  return chips.slice(0, 10);
}

export default function Standings() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getStandings()
      .then(setRows)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="state-box">
        <div className="spinner" />
        <p>Загрузка таблицы…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-box">
        <p className="error">Ошибка: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="standings-panel">
      <div className="panel-title">
        <h2>Турнирная таблица NHL</h2>
        <span className="panel-note">Обновляется каждые 10 минут</span>
      </div>
      <table className="standings">
        <thead>
          <tr>
            <th>#</th>
            <th className="th-team">Команда</th>
            <th>И</th>
            <th>О</th>
            <th>%</th>
            <th>Шайбы</th>
            <th>Форма (10)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.abbrev}>
              <td className={'pos' + (i < 3 ? ' top' + (i + 1) : '')}>{i + 1}</td>
              <td className="team-cell">
                {r.logo && <img src={r.logo} alt="" loading="lazy" />}
                <span>{r.name}</span>
              </td>
              <td>{r.gamesPlayed}</td>
              <td className="pts">{r.points}</td>
              <td>{(r.pointPct * 100).toFixed(1)}</td>
              <td>{r.goalsFor}:{r.goalsAgainst}</td>
              <td className="form-cell">
                {formChips(r).map((ch, j) => (
                  <span key={j} className={'form-chip ' + (ch === 'W' ? 'w' : 'l')}>{ch}</span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
