const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const { EventEmitter } = require('node:events');

const { handler } = require('../lambda/index.js');

// Per-test fake of the ESPN feed: reply(url) returns { events, status, body, fail }.
let reply;
let urls;

beforeEach(() => {
  urls = [];
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-20T12:00:00Z') });
  mock.method(console, 'error', () => {});
  mock.method(console, 'log', () => {});
  mock.method(Math, 'random', () => 0);
  mock.method(https, 'get', (url, options, onResponse) => {
    urls.push(url);
    const req = new EventEmitter();
    const { events, status = 200, body, fail } = reply(url);
    req.destroy = (err) => req.emit('error', err);
    req.setTimeout = (ms, onTimeout) => {
      if (fail === 'timeout') setImmediate(onTimeout);
    };
    if (fail === 'timeout') return req;
    setImmediate(() => {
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
});
afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

const score = (value) => (value === undefined ? undefined : { value });
const game = (date, bears, them, state = 'post', name = 'Green Bay Packers') => ({
  id: date,
  date,
  competitions: [{
    status: { type: { completed: state === 'post', state } },
    competitors: [
      { id: '9', score: score(them), team: { displayName: name } },
      { id: '3', score: score(bears), team: { displayName: 'Chicago Bears' } },
    ],
  }],
});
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

const invoke = (request) => new Promise((resolve, reject) => {
  handler({ version: '1.0', session: {}, context: { System: {} }, request }, {},
    (err, res) => (err ? reject(err) : resolve(res.response)));
});
const launch = () => invoke({ type: 'LaunchRequest' });
const intent = (name) => invoke({ type: 'IntentRequest', intent: { name } });
const ssml = (res) => res.outputSpeech.ssml;

test('loss: score, then sad trombone, then insult', async () => {
  reply = regularSeason(game('2026-10-11T17:00Z', 7, 31));
  const res = await launch();
  assert.match(ssml(res), /October 11, the Bears lost to the Green Bay Packers, 31 to 7\. <audio src="[^"]*sad-trombone\.mp3[^"]*"\/> They need to learn how to play football\./);
  assert.equal(res.shouldEndSession, true);
});

test('win: score, then cheering, then victory line', async () => {
  reply = regularSeason(game('2026-10-11T17:00Z', 31, 7));
  assert.match(ssml(await intent('GetResultIntent')), /beat the Green Bay Packers, 31 to 7\. <audio src="[^"]*cheer\.mp3[^"]*"\/> Bear down!/);
});

test('tie: no sound', async () => {
  reply = regularSeason(game('2026-10-11T17:00Z', 7, 7));
  const speech = ssml(await launch());
  assert.match(speech, /tied the Green Bay Packers, 7 to 7/);
  assert.doesNotMatch(speech, /<audio/);
});

test('uses the latest final and ignores upcoming or unscored games', async () => {
  const noStatus = game('2026-10-19T17:00Z', 1, 2);
  delete noStatus.competitions[0].status;
  reply = regularSeason(
    game('2026-10-11T17:00Z', 24, 20),
    game('2026-10-04T17:00Z', 0, 40),
    game('2026-10-25T17:00Z', undefined, undefined, 'pre'),
    game('2026-10-17T17:00Z', undefined, 3),
    game('2026-10-18T17:00Z', 3, undefined),
    noStatus,
  );
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('says so when a game is in progress', async () => {
  reply = withLive(scoreboard('0', '3', 'STATUS_IN_PROGRESS'), game('2026-10-11T17:00Z', 31, 7));
  assert.match(ssml(await launch()), /playing right now.*October 11, the Bears beat/);
});

test('uses a new final from the scoreboard before the schedule has it', async () => {
  reply = withLive(
    scoreboard('9', '17', 'STATUS_FINAL', { state: 'post' }),
    game('2026-10-11T17:00Z', 31, 7),
    game('2026-10-20T00:15Z', undefined, undefined, 'pre'),
  );
  const speech = ssml(await launch());
  assert.match(speech, /October 19, the Bears lost to the Green Bay Packers, 17 to 9/);
  assert.match(speech, /record is 1 and 1\.<\/speak>/);
  assert.doesNotMatch(speech, /playing right now/);
});

test('ignores preseason games on the scoreboard', async () => {
  reply = withLive(
    scoreboard('9', '17', 'STATUS_FINAL', { state: 'post', seasonType: 1 }),
    game('2026-10-11T17:00Z', 31, 7),
  );
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('winning record: backhanded compliment, even after a loss', async () => {
  reply = regularSeason(
    game('2026-09-13T17:00Z', 59, 37),
    game('2026-09-20T17:00Z', 27, 7),
    game('2026-10-11T17:00Z', 7, 31),
  );
  assert.match(ssml(await launch()), /learn how to play football\. Their regular season record is 2 and 1\. Even Ditka would not believe it\.<\/speak>/);
});

test('losing record: no compliment, and ties are counted', async () => {
  reply = regularSeason(
    game('2026-09-13T17:00Z', 0, 37),
    game('2026-09-20T17:00Z', 0, 7),
    game('2026-09-27T17:00Z', 7, 7),
    game('2026-10-11T17:00Z', 31, 7),
  );
  assert.match(ssml(await launch()), /Their regular season record is 1 and 2 and 1\.<\/speak>/);
});

test('a final in both feeds counts once in the record', async () => {
  reply = withLive(
    scoreboard('17', '9', 'STATUS_FINAL', { state: 'post' }),
    game('2026-10-11T17:00Z', 31, 7),
    game('2026-10-20T00:15Z', 17, 9),
  );
  assert.match(ssml(await launch()), /record is 2 and 0\./);
});

// A January with these playoff games ([week, bears, them]) after a 1 and 0 regular season.
const playoffs = (...results) => (url) => {
  if (url.endsWith('=2')) return { events: [game('2026-10-11T17:00Z', 31, 7)] };
  if (!url.endsWith('=3')) return { events: [] };
  return {
    events: results.map(([week, bears, them], i) => ({
      ...game(`2027-01-${16 + i}T18:00Z`, bears, them), week: { number: week },
    })),
  };
};
const january = () => mock.timers.setTime(Date.parse('2027-01-20T12:00:00Z'));

test('playoff win: round, what is next, and playoff record', async () => {
  january();
  for (const [results, expected] of [
    [[[1, 31, 27]], /in the Wild Card round, the Bears beat the Green Bay Packers, 31 to 27\. <audio [^>]*cheer[^>]*> Two more wins .* A playoff win! .* They are 1 and 0 in the playoffs\.<\/speak>/],
    [[[1, 31, 27], [2, 20, 17]], /in the Divisional round, .* One more win .* 2 and 0 in the playoffs/],
    [[[2, 20, 17], [3, 20, 17]], /in the NFC Championship game, .* going to the Super Bowl/],
    [[[undefined, 20, 17]], /in the playoffs, the Bears beat .*> A playoff win!/],
  ]) {
    reply = playoffs(...results);
    assert.match(ssml(await launch()), expected);
  }
});

test('playoff loss: season over and three insults', async () => {
  january();
  reply = playoffs([1, 31, 27], [2, 17, 20]);
  const speech = ssml(await launch());
  assert.match(speech, /in the Divisional round, the Bears lost to the Green Bay Packers, 20 to 17\. <audio [^>]*sad-trombone[^>]*> Their season is over\. They got all dressed up .* national television\. .* until next season\. They finished 1 and 1 in the playoffs\.<\/speak>/);
  assert.doesNotMatch(speech, /regular season/);
});

test('Super Bowl: double cheer for a win, its own insults for a loss', async () => {
  january();
  reply = playoffs([5, 20, 17]);
  assert.match(ssml(await launch()), /in the Super Bowl, the Bears beat .*(<audio [^>]*cheer[^>]*>){2} The Bears are the champions\. .* four times/);
  reply = playoffs([5, 17, 20]);
  assert.match(ssml(await launch()), /in the Super Bowl, the Bears lost .* Their season is over\. The whole planet .* commercials .* halftime show/);
});

test('playoff halftime: names the round, with its own insults when losing', async () => {
  const at = (bears, them) => {
    const live = scoreboard(bears, them, 'STATUS_HALFTIME', { seasonType: 3 });
    live.events.forEach((e) => { e.week = { number: 1 }; });
    return withLive(live);
  };
  reply = at('9', '17');
  assert.match(ssml(await launch()), /halftime in the Wild Card round, and the Bears are losing .*> They are thirty minutes from the couch\./);
  reply = at('17', '9');
  assert.match(ssml(await launch()), /halftime in the Wild Card round, and the Bears are somehow beating .* whole half to ruin/);
});

test('reads game status from the event when the competition has none', async () => {
  const final = game('2026-10-11T17:00Z', 31, 7);
  final.status = final.competitions[0].status;
  delete final.competitions[0].status;
  reply = regularSeason(final);
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('halftime, losing: sad trombone and three different insults', async () => {
  // '9' against '17' also catches comparing scores as text.
  reply = withLive(scoreboard('9', '17', 'STATUS_HALFTIME'), game('2026-10-11T17:00Z', 31, 7));
  const speech = ssml(await launch());
  assert.match(speech, /halftime, and the Bears are losing to the Green Bay Packers, 17 to 9\. <audio src="[^"]*sad-trombone\.mp3[^"]*"\/> They need to learn how to play football, .* leave the field\. .* than the offense\./);
  assert.doesNotMatch(speech, /October 11/);
});

test('halftime, leading or tied: one insult and no sound', async () => {
  for (const [bears, them, text] of [
    ['17', '9', 'somehow beating the Green Bay Packers, 17 to 9'],
    ['7', '7', 'tied with the Green Bay Packers, 7 to 7'],
  ]) {
    reply = withLive(scoreboard(bears, them, 'STATUS_HALFTIME'));
    const speech = ssml(await launch());
    assert.ok(speech.endsWith(`${text}. Do not get excited. They still have a whole half to ruin this.</speak>`), speech);
    assert.doesNotMatch(speech, /<audio/);
  }
});

test('still gives the last final when the live scoreboard is down', async () => {
  reply = withLive({ status: 500 }, game('2026-10-11T17:00Z', 31, 7));
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('January games belong to the season that started the year before', async () => {
  mock.timers.setTime(Date.parse('2027-01-20T12:00:00Z'));
  reply = (url) => ({ events: url.endsWith('season=2026&seasontype=3') ? [game('2027-01-17T18:00Z', 20, 10)] : [] });
  const speech = ssml(await launch());
  assert.match(speech, /January 17, in the playoffs, the Bears beat/);
  assert.match(speech, /1 and 0 in the playoffs/);
  assert.equal(urls.length, 3);
});

test('falls back to the previous season', async () => {
  reply = (url) => ({ events: url.includes('season=2025&') ? [game('2026-01-04T18:00Z', 20, 10)] : [] });
  assert.match(ssml(await launch()), /January 4, the Bears beat/);
});

test('no finished game anywhere, including a feed without events', async () => {
  reply = () => ({ body: '{}' });
  assert.match(ssml(await launch()), /could not find a finished Bears game/);
});

test('escapes markup in team names', async () => {
  reply = regularSeason(game('2026-10-11T17:00Z', 7, 31, 'post', 'A&B <"C">'));
  assert.match(ssml(await launch()), /A&amp;B &lt;&quot;C&quot;&gt;/);
});

for (const [name, failure] of Object.entries({
  'HTTP error': { status: 500 },
  'invalid JSON': { body: '<html>' },
  timeout: { fail: 'timeout' },
  'dropped connection': { fail: 'stream' },
})) {
  test(`feed failure: ${name}`, async () => {
    reply = () => failure;
    assert.match(ssml(await launch()), /could not reach the scoreboard/);
  });
}

test('help and fallback keep the session open', async () => {
  for (const name of ['AMAZON.HelpIntent', 'AMAZON.FallbackIntent']) {
    const res = await intent(name);
    assert.match(ssml(res), /did the Bears win/);
    assert.equal(res.shouldEndSession, false);
  }
});

test('stop, cancel and home end the session', async () => {
  for (const name of ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent']) {
    const res = await intent(name);
    assert.match(ssml(res), /Bear down/);
    assert.equal(res.shouldEndSession, true);
  }
});

test('session ended returns no speech', async () => {
  assert.equal((await invoke({ type: 'SessionEndedRequest' })).outputSpeech, undefined);
});

test('unknown intent reaches the error handler', async () => {
  assert.match(ssml(await intent('NopeIntent')), /fumbled/);
});
