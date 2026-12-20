// server/index.js — учебный Express-бэкенд «Hockey Arena»
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json());

// ---- кэш в памяти ----
const cache = new Map();
const TTL_MS = 60_000;       // обычные данные
const LIVE_TTL_MS = 15_000;  // мини-трансляция обновляется чаще
const STANDINGS_TTL_MS = 10 * 60_000;

async function fetchJson(url, { ttl = TTL_MS } = {}) {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.data;
  const res = await fetch(url);
  if (res.status === 429) throw new Error('Rate limit внешнего API');
  if (!res.ok) throw new Error('Внешний API: ' + res.status);
  const data = await res.json();
  cache.set(url, { data, expires: Date.now() + ttl });
  return data;
}

// ---- команда: id, аббревиатура, полное имя, логотип, счёт ----
function teamInfo(team) {
  return {
    id: team.id,
    abbrev: team.abbrev,
    name: [team.placeName?.default, team.commonName?.default].filter(Boolean).join(' '),
    logo: team.logo ?? '',
    score: team.score ?? null,
  };
}

function normalizeNhl(game) {
  return {
    id: game.id,
    startTimeUtc: game.startTimeUTC,
    state: game.gameState,          // FUT / LIVE / FINAL / OFF
    home: teamInfo(game.homeTeam),
    away: teamInfo(game.awayTeam),
    venue: game.venue?.default ?? '',
    period: game.periodDescriptor?.number ?? null,
    source: 'nhl',
  };
}

async function readMock() {
  try {
    return JSON.parse(await readFile(new URL('./mocks/matches.json', import.meta.url), 'utf8'));
  } catch {
    return [];
  }
}

// ---- турнирная таблица NHL (кэш 10 минут) ----
// Внимание: в ответе NHL поля называются pointPctg, goalFor, goalAgainst
async function getStandings() {
  const data = await fetchJson('https://api-web.nhle.com/v1/standings/now', { ttl: STANDINGS_TTL_MS });
  return (data.standings ?? [])
    .map((s) => ({
      abbrev: s.teamAbbrev?.default ?? '',
      name: s.teamName?.default ?? '',
      logo: s.teamLogo ?? '',
      gamesPlayed: s.gamesPlayed,
      points: s.points,
      pointPct: s.pointPctg,          // ← правильное имя поля
      wins: s.wins,
      losses: s.losses,
      otLosses: s.otLosses,
      goalsFor: s.goalFor,            // ← правильное имя поля
      goalsAgainst: s.goalAgainst,    // ← правильное имя поля
      l10Wins: s.l10Wins ?? 0,
      l10Losses: s.l10Losses ?? 0,
    }))
    .sort((a, b) => b.pointPct - a.pointPct);
}

// ---- расчёт коэффициентов из реальной статистики ----
// Рейтинг команды: процент набранных очков (вес 300) и разница шайб
// за игру (вес 40). Шкала сжата так, чтобы рейтинги NHL лежали
// примерно в 1250–1750 — как реальные Эло-рейтинги хоккейных команд,
// поэтому кэфы получаются в диапазонах, похожих на букмекерские.
// Домашнее преимущество 65 пунктов. Вероятность ничьей в основное
// время плавает от 21.5% (явный фаворит) до 27.5% (равная игра) —
// кэф на X меняется от матча к матчу, как у настоящих букмекеров.
// Маржа 6%: odds = (1 - margin) / p, оверраунд всегда ~106%.
function computeOdds(home, away) {
  const rating = (row) => {
    if (!row) return 1500;
    const pct = Number(row.pointPct);
    if (!Number.isFinite(pct)) return 1500;              // нет данных — нейтральный рейтинг
    const gp = Number(row.gamesPlayed);
    const gd = (Number(row.goalsFor) - Number(row.goalsAgainst)) / Math.max(1, Number.isFinite(gp) ? gp : 1);
    return 1500 + 300 * (pct - 0.5) + 40 * (Number.isFinite(gd) ? gd : 0);
  };

  const HOME_ADV = 65;
  const diff = rating(home) - rating(away) + HOME_ADV;
  const pHomeRaw = 1 / (1 + Math.pow(10, -diff / 400));

  // Чем ровнее матч, тем чаще овертайм (ничья в основное время)
  const closeness = 4 * pHomeRaw * (1 - pHomeRaw);
  const pDraw = 0.215 + 0.06 * closeness;

  const pHome = (1 - pDraw) * pHomeRaw;
  const pAway = 1 - pDraw - pHome;

  const MARGIN = 0.06;
  const toOdds = (p) => {
    const raw = (1 - MARGIN) / Math.max(p, 0.02); // защита от деления на ноль
    return Math.min(15, Math.max(1.01, raw));     // границы 1.01–15
  };

  const homeO = toOdds(pHome);
  const drawO = toOdds(pDraw);
  const awayO = toOdds(pAway);
  const overround = 1 / homeO + 1 / drawO + 1 / awayO; // ~1.064 = маржа букмекера

  return {
    home: homeO.toFixed(2),
    draw: drawO.toFixed(2),
    away: awayO.toFixed(2),
    prob: { home: pHome, draw: pDraw, away: pAway },
    margin: MARGIN,
    overround,
    model: 'nhl-standings',
  };
}

// ---- GET /api/standings — таблица лиги ----
app.get('/api/standings', async (req, res, next) => {
  try {
    res.json(await getStandings());
  } catch (err) { next(err); }
});

// ---- GET /api/matches?date=YYYY-MM-DD ----
app.get('/api/matches', async (req, res) => {
  try {
    const date = req.query.date ?? new Date().toISOString().slice(0, 10);
    const data = await fetchJson('https://api-web.nhle.com/v1/schedule/' + date);
    const games = data.gameWeek?.[0]?.games ?? [];

    // карта силы команд для расчёта кэфов
    const standings = await getStandings();
    const byAbbrev = new Map(standings.map((s) => [s.abbrev, s]));

    res.json(games.map((g) => {
      const m = normalizeNhl(g);
      if (m.state === 'FUT') {
        m.odds = computeOdds(byAbbrev.get(m.home.abbrev), byAbbrev.get(m.away.abbrev));
      }
      return m;
    }));
  } catch (err) {
    console.warn('NHL API недоступен, отдаю мок:', err.message);
    res.json(await readMock());
  }
});

// ---- GET /api/matches/:id — детальная статистика (boxscore) ----
app.get('/api/matches/:id', async (req, res, next) => {
  try {
    const data = await fetchJson(
      'https://api-web.nhle.com/v1/gamecenter/' + req.params.id + '/boxscore'
    );
    res.json(data);
  } catch (err) { next(err); }
});

// ---- GET /api/matches/:id/feed — мини-трансляция (play-by-play) ----
app.get('/api/matches/:id/feed', async (req, res, next) => {
  try {
    const data = await fetchJson(
      'https://api-web.nhle.com/v1/gamecenter/' + req.params.id + '/play-by-play',
      { ttl: LIVE_TTL_MS }
    );
    res.json({
      state: data.gameState,
      period: data.periodDescriptor?.number ?? null,
      plays: (data.plays ?? []).slice(-40).map((p) => ({
        id: p.eventId,
        type: p.typeDescKey,
        time: p.timeInPeriod,
        period: p.periodDescriptor?.number ?? null,
        teamId: p.details?.eventOwnerTeamId ?? null,
      })),
    });
  } catch (err) { next(err); }
});

// ---- GET /api/matches/:id/result — итоговый счёт для расчёта ставок ----
app.get('/api/matches/:id/result', async (req, res, next) => {
  try {
    const data = await fetchJson(
      'https://api-web.nhle.com/v1/gamecenter/' + req.params.id + '/boxscore'
    );
    res.json({
      id: data.id,
      state: data.gameState,
      homeScore: data.homeTeam?.score ?? null,
      awayScore: data.awayTeam?.score ?? null,
    });
  } catch (err) { next(err); }
});

// ---- демо-ставки: только память, реальных денег нет ----
const bets = [];
const OUTCOMES = new Set(['home', 'away', 'draw']);

app.post('/api/bets', (req, res) => {
  const { matchId, outcome, amount } = req.body ?? {};
  if (matchId === undefined) return res.status(400).json({ error: 'matchId обязателен' });
  if (!OUTCOMES.has(outcome)) return res.status(400).json({ error: 'outcome: home | away | draw' });
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000)
    return res.status(400).json({ error: 'amount должен быть от 1 до 10000' });
  const bet = { id: randomUUID(), demo: true, matchId, outcome, amount, createdAt: new Date().toISOString() };
  bets.push(bet);
  res.status(201).json(bet);
});

app.get('/api/bets', (req, res) => res.json(bets));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ---- раздача собранного фронтенда (для деплоя одним сервисом) ----
// Если client/dist собран — отдаём его и делаем SPA-fallback:
// любой GET не из /api получает index.html (роутинг на клиенте).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(clientDist, 'index.html'));
    }
    next();
  });
} else {
  // Фронтенд не собран — вместо пустого 404 подсказываем, что делать
  app.get('/', (req, res) => res.send('Frontend not built. Run: npm --prefix client run build'));
}

const PORT = process.env.PORT ?? 3001;
app.listen(PORT, () => console.log('API на http://localhost:' + PORT));
