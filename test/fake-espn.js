// Fakes ESPN for tests. feed.reply(url) returns { events, status, body, fail }.
const { mock } = require('node:test');
const https = require('node:https');
const { EventEmitter } = require('node:events');
const { forget } = require('../lambda/picker.js');

const feed = { reply: null, urls: [] };

function setup() {
  feed.urls = [];
  forget();
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-20T12:00:00Z') });
  mock.method(console, 'error', () => {});
  mock.method(console, 'log', () => {});
  mock.method(Math, 'random', () => 0);
  mock.method(https, 'get', (url, options, onResponse) => {
    feed.urls.push(url);
    const req = new EventEmitter();
    const { events, status = 200, body, fail } = url.includes('/standings') ? feed.standings : feed.reply(url);
    setImmediate(() => {
      if (fail === 'timeout') {
        req.emit('error', new Error(options.signal ? 'timed out' : 'no timeout was set'));
        return;
      }
      const res = new EventEmitter();
      Object.assign(res, { statusCode: status, resume() {}, setEncoding() {} });
      onResponse(res);
      if (fail === 'stream') {
        res.emit('error', new Error('connection reset'));
        return;
      }
      res.emit('data', body ?? JSON.stringify({ events }));
      res.emit('end');
    });
    return req;
  });
}
function teardown() {
  mock.restoreAll();
  mock.timers.reset();
}

const score = (value) => (value === undefined ? undefined : { value });
const game = (date, bears, them, state = 'post', name = 'Green Bay Packers') => ({
  id: date,
  date,
  competitions: [{
    status: { type: { completed: state === 'post', state } },
    competitors: [
      // Not a rival's real ID, so rivalry lines stay out unless a test asks for them.
      { id: '99', score: score(them), team: { displayName: name } },
      { id: '3', score: score(bears), team: { displayName: 'Chicago Bears' } },
    ],
  }],
});
const versus = (id, event) => {
  event.competitions[0].competitors[0].id = String(id);
  return event;
};
const regularSeason = (...events) => (url) => ({ events: url.endsWith('seasontype=2') ? events : [] });
// The live scoreboard lists every team's game and gives scores as strings.
const scoreboard = (bears, them, name, { state = 'in', seasonType = 2 } = {}) => {
  const live = { ...game('2026-10-20T00:15Z', 0, 0, state), season: { type: seasonType } };
  const [comp] = live.competitions;
  comp.status.type.name = name;
  comp.competitors[0].score = them;
  comp.competitors[1].score = bears;
  const other = structuredClone(live);
  other.competitions[0].competitors[1].id = '8';
  return { events: [other, live] };
};
const withLive = (live, ...events) => (url) => (url.endsWith('/scoreboard') ? live : regularSeason(...events)(url));

// A dull box score that earns no roast, plus any changes.
const boxscore = (bears = {}, them = {}) => {
  const team = (id, changes) => ({
    team: { id },
    statistics: Object.entries({
      turnovers: '0', sacksYardsLost: '1-7', totalPenaltiesYards: '3-24', thirdDownEff: '9-15',
      rushingYards: '160', netPassingYards: '257', totalYards: '390', ...changes,
    }).map(([name, displayValue]) => ({ name, displayValue })),
  });
  return { body: JSON.stringify({ boxscore: { teams: [team('99', them), team('3', bears)] } }) };
};
const withStats = (stats, reply) => (url) => (url.includes('/summary?event=') ? stats : reply(url));

// Standings for two divisions, with the Bears' seed and clincher as given.
const standings = ({ seed, clincher }) => {
  const entry = (id, displayName, wins, losses, ties, playoffSeed, clinched) => ({
    team: { id, displayName },
    stats: Object.entries({ wins, losses, ties, playoffSeed }).map(([name, value]) => ({ name, value }))
      .concat(clinched ? [{ name: 'clincher', displayValue: clinched }] : []),
  });
  const division = (...entries) => ({ standings: { entries } });
  return {
    body: JSON.stringify({
      children: [
        { children: [division(entry('2', 'Buffalo Bills', 11, 4, 0, 1))] },
        {
          children: [division(
            entry('16', 'Minnesota Vikings', 4, 11, 0, 15),
            entry('3', 'Chicago Bears', 12, 3, 0, seed, clincher),
            entry('8', 'Detroit Lions', 10, 5, 0, 5),
            entry('9', 'Green Bay Packers', 8, 6, 1, 8),
          )],
        },
      ],
    }),
  };
};
feed.standings = standings({ seed: 2 });

module.exports = {
  standings,
  feed, setup, teardown, game, versus, regularSeason, scoreboard, withLive, boxscore, withStats,
};
