// Reads Bears games from ESPN's unofficial feed.
const https = require('https');
const { log, timer } = require('./log');

const TEAM_ID = '3'; // Chicago Bears on ESPN
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// timeout covers the whole request. Alexa gives up after 8 seconds in total.
async function getJson(url, timeout = 3000) {
  const ms = timer();
  const path = url.replace(/^.*\/football\//, '');
  try {
    const body = await download(url, timeout);
    const data = JSON.parse(body);
    log.info('ESPN call', { path, ms: ms(), kb: Math.round(body.length / 1024) });
    return data;
  } catch (error) {
    log.warn('ESPN call failed', { path, ms: ms(), error });
    throw error;
  }
}

function download(url, timeout) {
  return new Promise((resolve, reject) => {
    const options = { headers: { 'User-Agent': 'bears-game-report' }, signal: AbortSignal.timeout(timeout) };
    const req = https.get(url, options, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`ESPN returned HTTP ${res.statusCode}`));
        return;
      }
      res.setEncoding('utf8');
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('error', reject);
      res.on('end', () => resolve(body));
    });
    req.on('error', reject);
  });
}

// The schedule gives scores as { value: 7 }, the scoreboard as '7'. No score yet gives NaN.
const points = ({ score }) => Number(score && typeof score === 'object' ? score.value : score);

function toGame(event, seasonType) {
  const comp = event.competitions[0];
  const isBears = (c) => String(c.id) === TEAM_ID;
  const bears = comp.competitors.find(isBears);
  const opponent = comp.competitors.find((c) => !isBears(c));
  const status = comp.status || event.status || {};
  return {
    id: event.id,
    seasonType,
    week: event.week && event.week.number,
    date: new Date(event.date),
    status: status.type || {},
    period: status.period,
    clock: status.displayClock,
    us: points(bears),
    them: points(opponent),
    opponent: esc(opponent.team.displayName),
    opponentId: String(opponent.id),
  };
}

// Regular season (2) and playoffs (3) for one season; preseason is ignored.
async function getGames(season) {
  return (await getEvents(season)).map(({ event, seasonType }) => toGame(event, seasonType));
}

async function getEvents(season) {
  const pages = await Promise.all([2, 3].map((t) => getJson(
    `${ESPN}/teams/${TEAM_ID}/schedule?season=${season}&seasontype=${t}`,
  )));
  return pages.flatMap(({ events = [] }, i) => events.map((event) => ({ event, seasonType: [2, 3][i] })));
}

// This week's Bears games. The scoreboard shows a new final before the schedule does.
async function getScoreboardGames() {
  try {
    const { events = [] } = await getJson(`${ESPN}/scoreboard`);
    return events
      .filter((e) => e.season.type !== 1
        && e.competitions[0].competitors.some((c) => String(c.id) === TEAM_ID))
      .map((e) => toGame(e, e.season.type));
  } catch (err) {
    log.warn('No scoreboard, using the schedule only', { error: err });
    return [];
  }
}

const isFinal = (g) => g.status.completed === true && Number.isFinite(g.us) && Number.isFinite(g.them);

async function getLatest(now = new Date()) {
  // An NFL season is named for the year it starts in; January games belong to the year before.
  const season = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const [board, schedule] = await Promise.all([getScoreboardGames(), getGames(season)]);
  const live = board.find((g) => g.status.state === 'in');
  // When both have the same game, keep only the scoreboard's final so the record counts it once.
  const finals = board.filter(isFinal);
  const seen = new Set(finals.map((g) => g.id));
  let games = [...finals, ...schedule.filter((g) => isFinal(g) && !seen.has(g.id))];
  if (!games.length) games = (await getGames(season - 1)).filter(isFinal);
  const last = games.sort((a, b) => b.date - a.date)[0];
  return { live, last, record: last && getRecord(games, last) };
}

// Regular season record, or the playoff record once the last game is a playoff game.
function getRecord(games, last) {
  const counted = games.filter((g) => g.seasonType === last.seasonType);
  const wins = counted.filter((g) => g.us > g.them).length;
  const losses = counted.filter((g) => g.us < g.them).length;
  return { wins, losses, ties: counted.length - wins - losses };
}

// Box score numbers for one game, or undefined if ESPN has none. Roasts are optional, so never throws.
async function getStats(id) {
  try {
    const { boxscore } = await getJson(`${ESPN}/summary?event=${id}`, 1500);
    const read = (team) => Object.fromEntries(team.statistics.map((s) => [s.name, s.displayValue]));
    const isBears = (t) => String(t.team.id) === TEAM_ID;
    const us = read(boxscore.teams.find(isBears));
    const them = read(boxscore.teams.find((t) => !isBears(t)));
    const pair = (text) => String(text).split('-').map(Number); // '4-29'
    const [sacks] = pair(us.sacksYardsLost);
    const [penalties, penaltyYards] = pair(us.totalPenaltiesYards);
    const [thirdDowns, thirdDownTries] = pair(us.thirdDownEff);
    return {
      turnovers: Number(us.turnovers),
      sacks,
      penalties,
      penaltyYards,
      thirdDowns,
      thirdDownTries,
      rushingYards: Number(us.rushingYards),
      passingYards: Number(us.netPassingYards),
      totalYards: Number(us.totalYards),
      yardsAllowed: Number(them.totalYards),
    };
  } catch (err) {
    log.warn('No box score, skipping the roast', { game: id, error: err });
    return undefined;
  }
}

const HOUR = 60 * 60 * 1000;

// The game being played now, if any, and the next one after it.
async function getUpcoming(now = new Date()) {
  const season = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const find = async (year) => {
    const games = (await getEvents(year))
      .map(({ event, seasonType }) => ({ ...toGame(event, seasonType), ...getDetails(event) }))
      .filter((g) => !g.status.completed)
      .sort((a, b) => a.date - b.date);
    return {
      live: games.find((g) => g.date <= now && now - g.date < 5 * HOUR),
      next: games.find((g) => g.date > now),
    };
  };
  const found = await find(season);
  // In the offseason, next season's schedule comes out in May.
  return found.live || found.next ? found : find(season + 1);
}

function getDetails(event) {
  const comp = event.competitions[0];
  // The schedule has { media: { shortName } } for each channel, the scoreboard { names: [] }.
  const channels = (comp.broadcasts || []).flatMap((b) => (b.media ? [b.media.shortName] : b.names));
  return {
    channels: [...new Set(channels)].map(esc),
    home: comp.competitors.find((c) => String(c.id) === TEAM_ID).homeAway === 'home',
    timeSet: event.timeValid !== false && comp.timeValid !== false,
  };
}

module.exports = {
  ESPN, TEAM_ID, getJson, getLatest, getStats, getUpcoming,
};
