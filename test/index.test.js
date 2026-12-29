const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

const { handler } = require('../lambda/index.js');
const { forget } = require('../lambda/picker.js');
const {
  feed, setup, teardown, game, versus, regularSeason, scoreboard, withLive, boxscore, withStats,
} = require('./fake-espn.js');

beforeEach(setup);
afterEach(teardown);

const invoke = (request) => new Promise((resolve, reject) => {
  handler({ version: '1.0', session: {}, context: { System: {} }, request }, {},
    (err, res) => (err ? reject(err) : resolve(res.response)));
});
const launch = () => invoke({ type: 'LaunchRequest' });
const intent = (name) => invoke({ type: 'IntentRequest', intent: { name } });
const ssml = (res) => res.outputSpeech.ssml;
// Tests get the first kind of insult that applies. This makes the next report use the last kind.
const useLastKind = () => {
  forget();
  let calls = 0;
  mock.method(Math, 'random', () => { calls += 1; return calls === 1 ? 0.99 : 0; });
};

test('loss: score, then sad trombone, then insult', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 17, 21));
  const res = await launch();
  assert.match(ssml(res), /October 11, the Bears lost to the Green Bay Packers, 21 to 17\. <audio src="[^"]*sad-trombone\.mp3[^"]*"\/> Their regular season record is 0 and 1\. They need to learn how to play football\.<\/speak>/);
  assert.equal(res.shouldEndSession, true);
});

test('win: score, then cheering, then victory line', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 31, 7));
  assert.match(ssml(await intent('GetResultIntent')), /beat the Green Bay Packers, 31 to 7\. <audio src="[^"]*cheer\.mp3[^"]*"\/> Their regular season record is 1 and 0\. Bear down! Somebody finally read the playbook\.<\/speak>/);
});

test('tie: crickets', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 7, 7));
  const speech = ssml(await launch());
  assert.match(speech, /tied the Green Bay Packers, 7 to 7\. <audio [^>]*crickets\.mp3/);
});

test('uses the latest final and ignores upcoming or unscored games', async () => {
  const noStatus = game('2026-10-19T17:00Z', 1, 2);
  delete noStatus.competitions[0].status;
  feed.reply = regularSeason(
    game('2026-10-11T17:00Z', 24, 20),
    game('2026-10-04T17:00Z', 0, 40),
    game('2026-10-25T17:00Z', undefined, undefined, 'pre'),
    game('2026-10-17T17:00Z', undefined, 3),
    game('2026-10-18T17:00Z', 3, undefined),
    noStatus,
  );
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('gives the live score when a game is in progress', async () => {
  const board = scoreboard('0', '3', 'STATUS_IN_PROGRESS');
  Object.assign(board.events[1].competitions[0].status, { period: 2, displayClock: '3:20' });
  feed.reply = withLive(board, game('2026-10-11T17:00Z', 31, 7));
  const speech = ssml(await launch());
  assert.match(speech, /losing to the Green Bay Packers, 3 to 0, with 3 minutes and 20 seconds left in the second quarter/);
  assert.doesNotMatch(speech, /October 11/);
});

test('uses a new final from the scoreboard before the schedule has it', async () => {
  feed.reply = withLive(
    scoreboard('9', '17', 'STATUS_FINAL', { state: 'post' }),
    game('2026-10-11T17:00Z', 31, 7),
    game('2026-10-20T00:15Z', undefined, undefined, 'pre'),
  );
  const speech = ssml(await launch());
  assert.match(speech, /October 19, the Bears lost to the Green Bay Packers, 17 to 9/);
  assert.match(speech, /record is 1 and 1\. They need/);
  assert.doesNotMatch(speech, /losing/);
});

test('ignores preseason games on the scoreboard', async () => {
  feed.reply = withLive(
    scoreboard('9', '17', 'STATUS_FINAL', { state: 'post', seasonType: 1 }),
    game('2026-10-11T17:00Z', 31, 7),
  );
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('winning record: backhanded compliment, even after a loss', async () => {
  feed.reply = regularSeason(
    game('2026-09-13T17:00Z', 59, 37),
    game('2026-09-20T17:00Z', 27, 7),
    game('2026-10-11T17:00Z', 17, 21),
  );
  useLastKind();
  assert.match(ssml(await launch()), /> Their regular season record is 2 and 1\. Even Ditka would not believe it\.<\/speak>/);
});

test('losing record: no compliment, and ties are counted', async () => {
  feed.reply = regularSeason(
    game('2026-09-13T17:00Z', 0, 37),
    game('2026-09-20T17:00Z', 0, 7),
    game('2026-09-27T17:00Z', 7, 7),
    game('2026-10-11T17:00Z', 31, 7),
  );
  useLastKind();
  assert.match(ssml(await launch()), /Their regular season record is 1 and 2 and 1\. Bear down!/);
});

test('a final in both feeds counts once in the record', async () => {
  feed.reply = withLive(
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
    [[[1, 31, 27]], /in the Wild Card round, the Bears beat the Green Bay Packers, 31 to 27\. <audio [^>]*cheer[^>]*> Two more wins and they are in the Super Bowl\. They are 1 and 0 in the playoffs\. A playoff win! Even Ditka is checking the replay\.<\/speak>/],
    [[[1, 31, 27], [2, 20, 17]], /in the Divisional round, .* One more win .* 2 and 0 in the playoffs/],
    [[[2, 20, 17], [3, 20, 17]], /in the NFC Championship game, .* going to the Super Bowl/],
    [[[undefined, 20, 17]], /in the playoffs, the Bears beat .*> They are 1 and 0 in the playoffs\. A playoff win!/],
  ]) {
    forget();
    feed.reply = playoffs(...results);
    assert.match(ssml(await launch()), expected);
  }
});

test('playoff loss: season over and one insult', async () => {
  january();
  feed.reply = playoffs([1, 31, 27], [2, 17, 20]);
  const speech = ssml(await launch());
  assert.match(speech, /in the Divisional round, the Bears lost to the Green Bay Packers, 20 to 17\. <audio [^>]*sad-trombone[^>]*> Their season is over\. They finished 1 and 1 in the playoffs\. They got all dressed up for the playoffs and forgot to bring a football team\.<\/speak>/);
  assert.doesNotMatch(speech, /regular season/);
});

test('Super Bowl: double cheer for a win, its own insults for a loss', async () => {
  january();
  feed.reply = playoffs([5, 20, 17]);
  assert.match(ssml(await launch()), /in the Super Bowl, the Bears beat .*(<audio [^>]*cheer[^>]*> ){2}The Bears are the champions\. .* four times/);
  feed.reply = playoffs([5, 17, 20]);
  assert.match(ssml(await launch()), /in the Super Bowl, the Bears lost .* Their season is over\. They finished 0 and 1 in the playoffs\. The whole planet was watching, and that is what they came up with\.<\/speak>/);
});

test('playoff halftime: names the round, with its own insults when losing', async () => {
  const at = (bears, them) => {
    const live = scoreboard(bears, them, 'STATUS_HALFTIME', { seasonType: 3 });
    live.events.forEach((e) => { e.week = { number: 1 }; });
    return withLive(live);
  };
  feed.reply = at('9', '17');
  assert.match(ssml(await launch()), /halftime in the Wild Card round, and the Bears are losing .*> They are thirty minutes from the couch\./);
  feed.reply = at('17', '9');
  assert.match(ssml(await launch()), /halftime in the Wild Card round, and the Bears are somehow beating .* whole half to ruin/);
});

test('reads game status from the event when the competition has none', async () => {
  const final = game('2026-10-11T17:00Z', 31, 7);
  final.status = final.competitions[0].status;
  delete final.competitions[0].status;
  feed.reply = regularSeason(final);
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('halftime, losing: sad trombone and one insult', async () => {
  // '9' against '17' also catches comparing scores as text.
  feed.reply = withLive(scoreboard('9', '17', 'STATUS_HALFTIME'), game('2026-10-11T17:00Z', 31, 7));
  const speech = ssml(await launch());
  assert.match(speech, /halftime, and the Bears are losing to the Green Bay Packers, 17 to 9\. <audio src="[^"]*sad-trombone\.mp3[^"]*"\/> They need to learn how to play football, and they have about twelve minutes to do it\.<\/speak>/);
  assert.doesNotMatch(speech, /October 11/);
});

test('halftime, leading or tied: one insult and no sound', async () => {
  for (const [bears, them, text] of [
    ['17', '9', 'somehow beating the Green Bay Packers, 17 to 9'],
    ['7', '7', 'tied with the Green Bay Packers, 7 to 7'],
  ]) {
    forget();
    feed.reply = withLive(scoreboard(bears, them, 'STATUS_HALFTIME'));
    const speech = ssml(await launch());
    assert.ok(speech.endsWith(`${text}. Do not get excited. They still have a whole half to ruin this.</speak>`), speech);
    assert.doesNotMatch(speech, /<audio/);
  }
});

test('still gives the last final when the live scoreboard is down', async () => {
  feed.reply = withLive({ status: 500 }, game('2026-10-11T17:00Z', 31, 7));
  assert.match(ssml(await launch()), /October 11, the Bears beat/);
});

test('January games belong to the season that started the year before', async () => {
  mock.timers.setTime(Date.parse('2027-01-20T12:00:00Z'));
  feed.reply = (url) => ({ events: url.endsWith('season=2026&seasontype=3') ? [game('2027-01-17T18:00Z', 20, 10)] : [] });
  const speech = ssml(await launch());
  assert.match(speech, /January 17, in the playoffs, the Bears beat/);
  assert.match(speech, /1 and 0 in the playoffs/);
  assert.equal(feed.urls.length, 4);
});

test('falls back to the previous season', async () => {
  feed.reply = (url) => ({ events: url.includes('season=2025&') ? [game('2026-01-04T18:00Z', 20, 10)] : [] });
  assert.match(ssml(await launch()), /January 4, the Bears beat/);
});

test('no finished game anywhere, including a feed without events', async () => {
  feed.reply = () => ({ body: '{}' });
  assert.match(ssml(await launch()), /could not find a finished Bears game/);
});

test('escapes markup in team names', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 7, 31, 'post', 'A&B <"C">'));
  assert.match(ssml(await launch()), /A&amp;B &lt;&quot;C&quot;&gt;/);
});

for (const [name, failure] of Object.entries({
  'HTTP error': { status: 500 },
  'invalid JSON': { body: '<html>' },
  timeout: { fail: 'timeout' },
  'dropped connection': { fail: 'stream' },
})) {
  test(`feed failure: ${name}`, async () => {
    feed.reply = () => failure;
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

test('blowouts have their own insults', async () => {
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 0, 21));
  assert.match(ssml(await launch()), /0 and 1\. That was not a game\. That was a crime scene\.<\/speak>/);
  feed.reply = regularSeason(game('2026-10-11T17:00Z', 0, 20));
  assert.match(ssml(await launch()), /0 and 1\. They need to learn how to play football\.<\/speak>/);
});

test('worse scores get worse sounds, after the game and at halftime', async () => {
  for (const [margin, sound] of [[9, 'sad-trombone'], [10, 'groan'], [20, 'groan'], [21, 'boo']]) {
    feed.reply = regularSeason(game('2026-10-11T17:00Z', 3, 3 + margin));
    assert.match(ssml(await launch()), new RegExp(`/${sound}\\.mp3"`));
    feed.reply = withLive(scoreboard('3', String(3 + margin), 'STATUS_HALFTIME'));
    assert.match(ssml(await launch()), new RegExp(`/${sound}\\.mp3"`));
  }
});

test('rivals have their own lines', async () => {
  for (const [id, bears, them, expected] of [
    [9, 21, 19, /1 and 0\. Beating Green Bay is the only thing that keeps this city warm\.<\/speak>/],
    [9, 19, 21, /0 and 1\. To Green Bay\. They lost to people who wear cheese on their heads\.<\/speak>/],
    [16, 19, 21, /0 and 1\. They were pillaged by people from Minnesota/],
  ]) {
    useLastKind();
    feed.reply = regularSeason(versus(id, game('2026-10-11T17:00Z', bears, them)));
    assert.match(ssml(await launch()), expected);
  }
});

test('roasts the box score, and stays quiet when nothing was bad', async () => {
  const loss = regularSeason(game('2026-10-11T17:00Z', 19, 21));
  const cases = [
    [boxscore({ turnovers: '4' }), /0 and 1\. 4 turnovers\. They were more generous than Santa\.<\/speak>/],
    [boxscore({ sacksYardsLost: '5-41' }), /sacked 5 times/],
    [boxscore({ totalPenaltiesYards: '11-95' }), /11 penalties for 95 yards/],
    [boxscore({ rushingYards: '-3' }), /-3 rushing yards/],
    [boxscore({ netPassingYards: '88' }), /88 passing yards/],
    [boxscore({ totalYards: '199' }), /199 total yards/],
    [boxscore({ thirdDownEff: '1-12' }), /converted 1 of 12 third downs/],
    [boxscore({}, { totalYards: '512' }), /gave up 512 yards/],
    [boxscore(), /0 and 1\. They need to learn how to play football\.<\/speak>/],
    [{ status: 500 }, /0 and 1\. They need to learn how to play football\.<\/speak>/],
  ];
  for (const [stats, expected] of cases) {
    useLastKind();
    feed.reply = withStats(stats, loss);
    assert.match(ssml(await launch()), expected);
  }
  assert.ok(feed.urls.includes('https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=2026-10-11T17:00Z'));
});

test('halftime roasts use first-half limits', async () => {
  useLastKind();
  feed.reply = withStats(boxscore({ sacksYardsLost: '2-15' }), withLive(scoreboard('9', '17', 'STATUS_HALFTIME')));
  assert.match(ssml(await launch()), /sacked 2 times/);
  useLastKind();
  feed.reply = withStats(boxscore({ rushingYards: '60' }), withLive(scoreboard('9', '17', 'STATUS_HALFTIME')));
  assert.doesNotMatch(ssml(await launch()), /rushing yards|They ran/);
});

test('every stat line works at its limits without broken numbers', () => {
  const { STAT_LINES } = require('../lambda/sayings.js');
  const awful = {
    turnovers: 5, sacks: 6, penalties: 12, penaltyYards: 100, thirdDowns: 0, thirdDownTries: 12,
    rushingYards: 10, passingYards: 20, totalYards: 30, yardsAllowed: 500,
  };
  for (const line of STAT_LINES) {
    for (const half of [true, false]) assert.ok(line.when(awful, half));
    assert.doesNotMatch(line.say(awful), /undefined|NaN|[<>&]/);
  }
});
